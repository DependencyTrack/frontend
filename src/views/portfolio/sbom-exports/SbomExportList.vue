<template>
  <div class="animated fadeIn" v-permission="VIEW_PORTFOLIO">
    <token-paginated-table
      ref="table"
      :base-url="exportsUrl"
      :columns="columns"
      :options="options"
      page-size-storage-key="SbomExportListPageSize"
    />
  </div>
</template>

<script setup>
import axios from 'axios';
import { onBeforeUnmount, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import xssFilters from 'xss-filters';
import { dialogs, toastr } from '@/plugins/toastr';
import api from '@/shared/api.json';
import common from '@/shared/common';
import { VIEW_PORTFOLIO } from '@/shared/permissions';
import TokenPaginatedTable from '@/views/components/TokenPaginatedTable.vue';
import { hasContent, isInProgress, variantLabels } from './sbomExports';

const POLL_INTERVAL_MS = 5000;

const STATUS_VARIANTS = {
  QUEUED: 'secondary',
  RUNNING: 'info',
  COMPLETED: 'success',
  COMPLETED_WITH_ERRORS: 'warning',
  FAILED: 'danger',
};

const { t } = useI18n();
const table = useTemplateRef('table');
const exportsUrl = `${api.BASE_URL}/${api.URL_SBOM_EXPORTS}`;

let pollTimer = null;
let unmounted = false;

const text = (value) => xssFilters.inHTMLData(String(value ?? ''));
const attr = (value) => xssFilters.inDoubleQuotedAttr(String(value ?? ''));
const timestamp = (value) =>
  value ? common.formatTimestamp(value, true) : '-';

function statusLabel(status) {
  const labels = {
    QUEUED: t('message.status_queued'),
    RUNNING: t('message.status_running'),
    COMPLETED: t('message.status_completed'),
    COMPLETED_WITH_ERRORS: t('message.status_completed_with_errors'),
    FAILED: t('message.status_failed'),
  };
  return labels[status] ?? status;
}

function progressBar(row) {
  const total = row.projects_total;
  if (total === 0 && isInProgress(row.status)) {
    // The selection is not resolved yet.
    return '-';
  }
  const done =
    row.projects_exported + row.projects_skipped + row.projects_failed;
  const width = (count) =>
    total > 0 ? `${Math.min(100, (100 * count) / total).toFixed(2)}%` : '0%';
  const breakdown = t('message.sbom_export_progress', {
    exported: row.projects_exported,
    skipped: row.projects_skipped,
    failed: row.projects_failed,
  });
  return (
    `<div class="d-flex align-items-center gap-2" style="min-width: 8rem" title="${attr(breakdown)}">` +
    `<div class="progress flex-grow-1" role="progressbar" aria-label="${attr(t('message.progress'))}" ` +
    `aria-valuemin="0" aria-valuemax="${attr(total)}" aria-valuenow="${attr(done)}" aria-valuetext="${attr(breakdown)}">` +
    `<div class="progress-bar bg-success" style="width: ${attr(width(row.projects_exported))}"></div>` +
    `<div class="progress-bar bg-secondary" style="width: ${attr(width(row.projects_skipped))}"></div>` +
    `<div class="progress-bar bg-danger" style="width: ${attr(width(row.projects_failed))}"></div>` +
    `</div>` +
    `<span class="text-nowrap">${text(done)} / ${text(total)}</span>` +
    (row.projects_failed > 0
      ? `<span class="text-danger text-nowrap">${text(t('message.sbom_export_projects_failed', { count: row.projects_failed }))}</span>`
      : '') +
    `</div>`
  );
}

const columns = [
  {
    title: t('message.created'),
    field: 'created_at',
    formatter: timestamp,
  },
  {
    title: t('message.type'),
    field: 'variant',
    formatter: (value) => text(variantLabels(t)[value] ?? value),
  },
  {
    title: t('message.format'),
    field: 'format',
    formatter: text,
  },
  {
    title: t('message.cyclonedx_version'),
    field: 'spec_version',
    // CSV exports have no CycloneDX version.
    formatter: (value) => text(value ?? '-'),
  },
  {
    title: t('message.status'),
    field: 'status',
    formatter: (value, row) => {
      const variant = STATUS_VARIANTS[value] ?? 'secondary';
      const badge = `<span class="badge text-bg-${variant}">${text(statusLabel(value))}</span>`;
      const reason = row.failure_reason
        ? `<div class="small text-body-secondary">${text(row.failure_reason)}</div>`
        : '';
      return badge + reason;
    },
  },
  {
    title: t('message.progress'),
    field: 'projects_total',
    formatter: (_value, row) => progressBar(row),
  },
  {
    title: t('message.started'),
    field: 'started_at',
    visible: false,
    formatter: timestamp,
  },
  {
    title: t('message.completed'),
    field: 'completed_at',
    formatter: timestamp,
  },
  {
    title: t('message.expires'),
    field: 'expires_at',
    formatter: timestamp,
  },
  {
    title: t('message.actions'),
    field: 'uuid',
    align: 'center',
    formatter: (_value, row) => {
      const download = attr(t('message.download'));
      const remove = attr(t('message.delete'));
      return (
        (hasContent(row.status)
          ? `<button type="button" class="btn btn-sm btn-outline-primary action-btn" data-action="download" title="${download}" aria-label="${download}"><i class="fa fa-download" aria-hidden="true"></i></button> `
          : '') +
        `<button type="button" class="btn btn-sm btn-outline-danger action-btn" data-action="delete" title="${remove}" aria-label="${remove}"><i class="fa fa-trash" aria-hidden="true"></i></button>`
      );
    },
    events: {
      'click .action-btn': (event, _value, row) => {
        const button = event.currentTarget;
        if (button.dataset.action === 'download') {
          download(button, row);
        } else if (button.dataset.action === 'delete') {
          remove(row);
        }
      },
    },
  },
];

const options = {
  uniqueId: 'uuid',
  formatNoMatches: () => t('message.sbom_exports_empty'),
  // Receives the rows of the current page after every load or update.
  onPostBody: (rows) => {
    if (rows.some((row) => isInProgress(row.status))) {
      schedulePoll();
    } else {
      stopPolling();
    }
  },
};

function innerTable() {
  return table.value?.$refs.table;
}

async function download(button, row) {
  button.disabled = true;
  try {
    await common.downloadAttachment(
      axios,
      `${exportsUrl}/${row.uuid}/content`,
      {},
      'sbom-export.zip',
    );
  } catch {
    // The response interceptor already reported the error.
  } finally {
    button.disabled = false;
  }
}

async function remove(row) {
  if (!(await dialogs.confirmDelete())) {
    return;
  }
  try {
    await axios.delete(`${exportsUrl}/${row.uuid}`);
  } catch {
    // The response interceptor already reported the error.
    return;
  }
  toastr.s(t('message.sbom_export_deleted'));
  await table.value?.refreshCurrentPage();
}

function schedulePoll() {
  if (pollTimer || unmounted) {
    return;
  }
  pollTimer = setTimeout(poll, POLL_INTERVAL_MS);
}

function stopPolling() {
  clearTimeout(pollTimer);
  pollTimer = null;
}

// Refreshes the exports of the current page that are still in progress.
// The table re-renders after the update, and its onPostBody polls again if any still is.
async function poll() {
  pollTimer = null;
  const running = (innerTable()?.getData() ?? []).filter((row) =>
    isInProgress(row.status),
  );
  if (running.length === 0) {
    return;
  }
  try {
    const responses = await Promise.all(
      running.map((row) =>
        axios.get(`${exportsUrl}/${row.uuid}`, {
          // Deleted elsewhere in the meantime.
          validateStatus: (status) => status === 200 || status === 404,
        }),
      ),
    );
    if (unmounted) {
      return;
    }
    if (responses.some((response) => response.status === 404)) {
      await table.value?.refreshCurrentPage();
      return;
    }
    innerTable()?.updateByUniqueId(
      responses.map(({ data }) => ({ id: data.uuid, row: data })),
    );
  } catch {
    // The response interceptor already reported the error. Polling stops so its toast does not repeat
    // every five seconds; the table's refresh button starts it again.
  }
}

onBeforeUnmount(() => {
  unmounted = true;
  stopPolling();
});
</script>
