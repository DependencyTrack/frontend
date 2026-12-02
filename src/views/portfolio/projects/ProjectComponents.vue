<template>
  <div>
    <filter-bar
      toolbar-id="componentsToolbar"
      :add-filter-options="addFilterOptions"
      :active-filter-count="activeFilterCount"
      @show-filter="showFilter"
      @clear-all="clearAllFilters"
    >
      <boolean-filter-pill
        v-if="isFilterVisible('onlyOutdated')"
        :field-label="$t('message.outdated')"
        field-name="onlyOutdated"
        icon="fa-exclamation-triangle"
        v-model="onlyOutdated"
      />
      <boolean-filter-pill
        v-if="isFilterVisible('onlyDirect')"
        :field-label="$t('message.direct')"
        field-name="onlyDirect"
        icon="fa-level-down"
        v-model="onlyDirect"
      />
      <template #actions>
        <b-button
          size="sm"
          variant="outline-primary"
          :title="$t('message.add_component')"
          @click="showProjectAddComponentModal = true"
          v-permission:or="[
            PERMISSIONS.PORTFOLIO_MANAGEMENT,
            PERMISSIONS.PORTFOLIO_MANAGEMENT_UPDATE,
          ]"
        >
          <span class="fa fa-plus" aria-hidden="true"></span>
          {{ $t('message.add') }}
        </b-button>
        <b-button
          size="sm"
          variant="outline-danger"
          :disabled="selectedCount === 0"
          :title="
            selectedCount === 0
              ? $t('message.remove_component_select_first')
              : $t('message.remove_component')
          "
          @click="removeDependencies"
          v-permission:or="[
            PERMISSIONS.PORTFOLIO_MANAGEMENT,
            PERMISSIONS.PORTFOLIO_MANAGEMENT_DELETE,
          ]"
        >
          <span class="fa fa-trash" aria-hidden="true"></span>
          {{ $t('message.remove') }}
        </b-button>
        <b-dropdown
          size="sm"
          variant="outline-primary"
          :title="$t('message.download_component')"
          v-permission="PERMISSIONS.VIEW_PORTFOLIO"
        >
          <template #button-content>
            <span class="fa fa-download" aria-hidden="true"></span>
            {{ $t('message.download') }}
          </template>
          <b-dropdown-item @click="downloadTable('csv')" href="#">{{
            $t('message.csv_filetype')
          }}</b-dropdown-item>
        </b-dropdown>
      </template>
    </filter-bar>
    <token-paginated-table
      ref="table"
      :base-url="tableBaseUrl"
      :extra-query-params="extraQueryParams"
      :columns="columns"
      :options="tableOptions"
      page-size-storage-key="ProjectComponentsPageSize"
      @visible-columns="onVisibleColumns"
    />
    <project-add-component-modal
      v-model="showProjectAddComponentModal"
      :uuid="this.uuid"
      v-on:refreshTable="onComponentAdded"
    />
  </div>
</template>

<script>
import { compareVersions } from '@/shared/utils';
import ComponentOccurrenceListModal from '@/views/portfolio/projects/ComponentOccurrenceListModal.vue';
import ProjectAddComponentModal from '@/views/portfolio/projects/ProjectAddComponentModal.vue';
import ModalLinkCell from '@/views/components/ModalLinkCell.vue';
import TokenPaginatedTable from '@/views/components/TokenPaginatedTable.vue';
import FilterBar from '@/views/components/FilterBar.vue';
import BooleanFilterPill from '@/views/components/BooleanFilterPill.vue';
import $ from 'jquery';
import xssFilters from 'xss-filters';
import permissionsMixin from '../../../mixins/permissionsMixin';
import common from '../../../shared/common';
import SeverityProgressBar from '../../components/SeverityProgressBar.vue';
import { get } from 'lodash-es';
import bootstrapTableMixin from '@/mixins/bootstrapTableMixin';
import filterPillsMixin from '@/mixins/filterPillsMixin';
import { buildHashVerificationColumn } from '@/shared/hashVerificationColumn';
import ComponentLicenseDropdown from '@/views/components/ComponentLicenseDropdown.vue';
import eventBus from '@/shared/eventbus';

const EXPAND_BY_COLUMN = {
  metrics: 'metrics',
  version: 'package_metadata',
  latest_version: 'package_metadata',
  occurrence_count: 'occurrence_count',
  'package_artifact_metadata.published_at': 'package_artifact_metadata',
  'hash_verification.status': 'package_artifact_metadata',
};

const COLUMN_DEFAULT_VISIBILITY = {
  name: true,
  version: true,
  'package_artifact_metadata.published_at': false,
  latest_version: false,
  group: true,
  classifier: false,
  scope: false,
  internal: true,
  'hash_verification.status': false,
  license: true,
  occurrence_count: false,
  last_inherited_risk_score: true,
  metrics: true,
};

function storedVisibility(field) {
  if (!localStorage) return null;
  const stored = localStorage.getItem(
    'ProjectComponentsShow' + common.capitalize(field),
  );
  if (stored === null) return null;
  return stored === 'true';
}

function initialColumnVisible(field) {
  const stored = storedVisibility(field);
  return stored !== null ? stored : COLUMN_DEFAULT_VISIBILITY[field] === true;
}

function readSort() {
  const def = { name: 'name', order: 'asc' };
  if (!localStorage) return def;
  return {
    name: localStorage.getItem('ProjectComponentsSortName') ?? def.name,
    order: localStorage.getItem('ProjectComponentsSortOrder') ?? def.order,
  };
}

export default {
  components: {
    BooleanFilterPill,
    FilterBar,
    ProjectAddComponentModal,
    TokenPaginatedTable,
  },
  mixins: [bootstrapTableMixin, filterPillsMixin, permissionsMixin],
  props: {
    uuid: String,
    project: Object,
  },
  data() {
    const initialVisibleColumns = Object.keys(COLUMN_DEFAULT_VISIBILITY).filter(
      (f) => initialColumnVisible(f),
    );
    const sort = readSort();
    return {
      showProjectAddComponentModal: false,
      onlyOutdated: false,
      onlyDirect: false,
      booleanFilters: ['onlyOutdated', 'onlyDirect'],
      selectedCount: 0,
      searchText: null,
      visibleColumns: initialVisibleColumns,
      columns: this.buildColumns(),
      tableOptions: {
        toolbar: '#componentsToolbar',
        search: true,
        searchable: false,
        buttons: {
          toggleAllLicenses: {
            icon: 'fa fa-expand',
            attributes: {
              title: this.$t('message.expand_all_licenses'),
              'aria-label': this.$t('message.expand_all_licenses'),
              'aria-pressed': 'false',
            },
            event: () => {
              this.toggleAllLicenses();
            },
          },
        },
        buttonsOrder: ['refresh', 'toggleAllLicenses', 'columns'],
        onSearch: (text) => {
          this.searchText = text;
        },
        queryParams: () => ({}),
        onPostBody: () => {
          this.mountCells();
          this.initializeTooltips();
          // Reloading a page rebuilds the rows, dropping any selection.
          this.updateSelectionCount();
          this.updateLicenseToggleButton();
        },
        onCheck: () => this.updateSelectionCount(),
        onUncheck: () => this.updateSelectionCount(),
        onCheckAll: () => this.updateSelectionCount(),
        onUncheckAll: () => this.updateSelectionCount(),
        onColumnSwitch: (field, checked) => {
          if (localStorage) {
            localStorage.setItem(
              'ProjectComponentsShow' + common.capitalize(field),
              checked.toString(),
            );
          }
        },
        onSort: (name, order) => {
          this.sortBy = name;
          this.sortDirection = order;
          if (localStorage) {
            localStorage.setItem('ProjectComponentsSortName', name);
            localStorage.setItem('ProjectComponentsSortOrder', order);
          }
        },
        sortName: sort.name,
        sortOrder: sort.order,
      },
      sortBy: sort.name,
      sortDirection: sort.order,
      allLicensesExpanded: false,
    };
  },
  computed: {
    allFilterDefs() {
      const defs = [
        {
          name: 'onlyOutdated',
          label: this.$t('message.outdated'),
          description: this.$t('message.only_outdated_tooltip'),
          icon: 'fa-exclamation-triangle',
        },
      ];
      if (this.project && this.project.directDependencies) {
        defs.push({
          name: 'onlyDirect',
          label: this.$t('message.direct'),
          description: this.$t('message.only_direct_tooltip'),
          icon: 'fa-level-down',
        });
      }
      return defs;
    },
    componentsUrl() {
      return `${this.$api.BASE_URL}/api/v2/projects/${this.uuid}/components`;
    },
    tableBaseUrl() {
      return common.setQueryParams(this.componentsUrl, this.buildBaseParams());
    },
    extraQueryParams() {
      const expand = new Set();
      for (const field of this.visibleColumns) {
        if (EXPAND_BY_COLUMN[field]) {
          expand.add(EXPAND_BY_COLUMN[field]);
        }
      }
      if (expand.size === 0) {
        return {};
      }
      return { expand: [...expand] };
    },
  },
  methods: {
    buildBaseParams() {
      const params = {
        only_outdated: this.onlyOutdated ? 'true' : 'false',
        only_direct: this.onlyDirect ? 'true' : 'false',
        sort_by: this.sortBy || 'name',
        sort_direction: (this.sortDirection || 'asc').toUpperCase(),
      };
      if (this.searchText) {
        params.q = this.searchText;
      }
      return params;
    },
    buildColumns() {
      return [
        {
          field: 'state',
          checkbox: true,
          align: 'center',
        },
        {
          title: this.$t('message.component'),
          field: 'name',
          sortable: true,
          visible: initialColumnVisible('name'),
          formatter: (value, row) => {
            let url = xssFilters.uriInUnQuotedAttr(
              '../../../components/' + row.uuid,
            );
            let dependencyGraphUrl = xssFilters.uriInUnQuotedAttr(
              '../../../projects/' + this.uuid + '/dependencyGraph/' + row.uuid,
            );
            return (
              `<a href="${dependencyGraphUrl}"><i class="fa fa-sitemap" aria-hidden="true" style="float:right; padding-top: 4px; cursor:pointer" data-bs-toggle="tooltip" data-bs-placement="bottom" title="Show in dependency graph"></i></a> ` +
              `<a href="${url}">${xssFilters.inHTMLData(value)}</a>`
            );
          },
        },
        {
          title: this.$t('message.version'),
          field: 'version',
          sortable: false,
          visible: initialColumnVisible('version'),
          formatter: (value, row) => {
            const latest =
              row.package_metadata && row.package_metadata.latest_version
                ? row.package_metadata.latest_version
                : null;
            if (latest) {
              const cmp = compareVersions(latest, row.version);
              if (cmp > 0) {
                return (
                  '<span class="d-flex justify-content-between gap-1">' +
                  xssFilters.inHTMLData(row.version) +
                  '<span data-bs-toggle="tooltip" data-bs-placement="bottom" title="Risk: Outdated component. Current version is: ' +
                  xssFilters.inDoubleQuotedAttr(latest) +
                  '"><i class="fa fa-exclamation-triangle status-warning" aria-hidden="true"></i></span></span>'
                );
              } else if (cmp < 0) {
                return (
                  '<span class="d-flex justify-content-between gap-1">' +
                  xssFilters.inHTMLData(row.version) +
                  '<span data-bs-toggle="tooltip" data-bs-placement="bottom" title="Risk: Unstable component. Current stable version is: ' +
                  xssFilters.inDoubleQuotedAttr(latest) +
                  '"><i class="fa fa-exclamation-circle" aria-hidden="true"></i></span></span>'
                );
              }
              return (
                '<span class="d-flex justify-content-between gap-1">' +
                xssFilters.inHTMLData(row.version) +
                '<span data-bs-toggle="tooltip" data-bs-placement="bottom" title="Component version is the latest available from the configured repositories"><i class="fa fa-check status-passed" aria-hidden="true"></i></span></span>'
              );
            }
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.published'),
          field: 'package_artifact_metadata.published_at',
          sortable: true,
          visible: initialColumnVisible(
            'package_artifact_metadata.published_at',
          ),
          formatter(value) {
            if (value != null) {
              return xssFilters.inHTMLData(common.formatTimestamp(value));
            }
            return '';
          },
        },
        {
          title: this.$t('message.latest_version'),
          field: 'latest_version',
          sortable: false,
          visible: initialColumnVisible('latest_version'),
          formatter(_, row) {
            const latest =
              row.package_metadata && row.package_metadata.latest_version
                ? row.package_metadata.latest_version
                : '';
            return xssFilters.inHTMLData(latest);
          },
        },
        {
          title: this.$t('message.group'),
          field: 'group',
          sortable: true,
          visible: initialColumnVisible('group'),
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.classifier'),
          field: 'classifier',
          sortable: false,
          visible: initialColumnVisible('classifier'),
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.scope'),
          field: 'scope',
          sortable: false,
          visible: initialColumnVisible('scope'),
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.internal'),
          field: 'internal',
          sortable: false,
          visible: initialColumnVisible('internal'),
          align: 'center',
          class: 'tight',
          formatter(value) {
            return value === true ? '<i class="fa fa-check-square-o" />' : '';
          },
        },
        buildHashVerificationColumn({
          $t: this.$t.bind(this),
          cell: this.cell,
          visible: initialColumnVisible('hash_verification.status'),
        }),
        {
          title: `${xssFilters.inHTMLData(this.$t('message.license'))} <span
            data-bs-toggle="tooltip"
            data-bs-placement="bottom"
            title="${xssFilters.inDoubleQuotedAttr(this.$t('message.license_acknowledgement_hint'))}"
            tabindex="0"
            aria-label="${xssFilters.inDoubleQuotedAttr(this.$t('message.license_acknowledgement_hint'))}"
          ><i class="fa fa-info-circle ms-1" aria-hidden="true"></i></span>`,
          field: 'license',
          sortable: false,
          visible: initialColumnVisible('license'),
          formatter: (_value, row) =>
            this.cell(ComponentLicenseDropdown, {
              componentUuid: row.uuid,
              initiallyExpanded: this.allLicensesExpanded,
            }),
        },
        {
          title: this.$t('message.occurrences'),
          field: 'occurrence_count',
          sortable: false,
          class: 'tight',
          visible: initialColumnVisible('occurrence_count'),
          formatter: (value, row) => {
            if (value) {
              return this.cell(ModalLinkCell, {
                text: value,
                modal: ComponentOccurrenceListModal,
                modalProps: {
                  componentUuid: row.uuid,
                  componentName: row.name,
                },
              });
            }
            return `<span class="d-flex justify-content-between gap-1">${value}<span data-bs-toggle="tooltip" data-bs-placement="bottom" title="${this.$t('message.occurrences_none_hint')}"><i class="fa fa-question-circle" aria-hidden="true"></i></span></span>`;
          },
        },
        {
          title: this.$t('message.risk_score'),
          field: 'last_inherited_risk_score',
          sortable: true,
          visible: initialColumnVisible('last_inherited_risk_score'),
          class: 'tight',
        },
        {
          title: this.$t('message.vulnerabilities'),
          field: 'metrics',
          sortable: false,
          visible: initialColumnVisible('metrics'),
          formatter: (metrics) => {
            if (metrics == null) {
              return '-';
            }
            return this.cell(SeverityProgressBar, {
              vulnerabilities: metrics.vulnerabilities,
              critical: metrics.critical,
              high: metrics.high,
              medium: metrics.medium,
              low: metrics.low,
              unassigned: metrics.unassigned,
            });
          },
        },
      ];
    },
    initializeTooltips() {
      $('[data-bs-toggle="tooltip"]').tooltip({
        trigger: 'hover',
      });
    },
    onVisibleColumns(fields) {
      this.visibleColumns = fields;
    },
    async removeDependencies() {
      const bt = this.innerBootstrapTable();
      if (!bt) return;
      const selections = bt.getSelections();
      if (selections.length === 0) return;
      if (
        !(await this.$confirmDelete({
          title: this.$t('message.remove_component'),
        }))
      )
        return;
      for (let i = 0; i < selections.length; i++) {
        const url = `${this.$api.BASE_URL}/${this.$api.URL_COMPONENT}/${selections[i].uuid}`;
        this.axios
          .delete(url)
          .then(() => {
            if (this.$refs.table) {
              this.$refs.table.refreshCurrentPage();
            }
            this.$toastr.s(this.$t('message.component_deleted'));
          })
          .catch(() => {
            this.$toastr.w(this.$t('condition.unsuccessful_action'));
          });
      }
      bt.uncheckAll();
    },
    updateSelectionCount() {
      const bt = this.innerBootstrapTable();
      this.selectedCount = bt ? bt.getSelections().length : 0;
    },
    innerBootstrapTable() {
      return this.$refs.table && this.$refs.table.$refs
        ? this.$refs.table.$refs.table
        : null;
    },
    buildTableFile(items, fileType) {
      if (fileType !== 'csv') {
        return;
      }
      const header = [
        'name',
        'version',
        'group',
        'internal',
        'resolved_license.license_id',
        'last_inherited_risk_score',
        'metrics.vulnerabilities',
      ];
      const csvEscape = (v) => {
        if (v === null || v === undefined) return '';
        const s = String(v);
        return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csv = [
        header.join(','),
        ...items.map((row) =>
          header.map((h) => csvEscape(get(row, h, ''))).join(','),
        ),
      ].join('\r\n');
      common.saveBlob(new Blob([csv]), 'componentTable.csv');
    },
    async downloadTable(fileType) {
      const result = await this.downloadAllComponents();
      if (result.partial) {
        this.$toastr.w(this.$t('message.component_download_partial'));
      }
      this.buildTableFile(result.items, fileType);
    },
    async downloadAllComponents() {
      const items = [];
      let url = common.setQueryParams(this.componentsUrl, {
        ...this.buildBaseParams(),
        limit: 100,
        expand: ['metrics', 'package_metadata'],
      });
      // Follow next_page_token until exhausted. Cap iterations to guard
      // against runaway loops if the backend misbehaves.
      for (let i = 0; i < 10000; i++) {
        let response;
        try {
          response = await this.axios.get(url);
        } catch (e) {
          console.error(e);
          return { items, partial: true };
        }
        const pageItems = response.data.items || [];
        items.push(...pageItems);
        const nextToken = response.data.next_page_token;
        if (!nextToken) return { items, partial: false };
        url = common.setQueryParams(url, { page_token: nextToken });
      }
      return { items, partial: true };
    },
    onComponentAdded() {
      if (this.$refs.table) {
        this.$refs.table.refreshCurrentPage();
      }
    },
    toggleAllLicenses() {
      this.allLicensesExpanded = !this.allLicensesExpanded;

      eventBus.emit(
        'set-all-component-licenses-expanded',
        this.allLicensesExpanded,
      );

      this.$nextTick(() => {
        this.updateLicenseToggleButton();
      });
    },
    updateLicenseToggleButton() {
      const button = this.$el.querySelector('button[name="toggleAllLicenses"]');

      if (!button) {
        return;
      }

      const expanded = this.allLicensesExpanded;
      const title = expanded
        ? this.$t('message.collapse_all_licenses')
        : this.$t('message.expand_all_licenses');
      const icon = button.querySelector('i');

      button.title = title;
      button.setAttribute('aria-label', title);
      button.setAttribute('aria-pressed', expanded.toString());

      if (icon) {
        icon.classList.toggle('fa-expand', !expanded);
        icon.classList.toggle('fa-compress', expanded);
      }
    },
    resetAllLicensesExpanded() {
      this.allLicensesExpanded = false;

      eventBus.emit('set-all-component-licenses-expanded', false);

      this.$nextTick(() => {
        this.updateLicenseToggleButton();
      });
    },
  },
};
</script>
