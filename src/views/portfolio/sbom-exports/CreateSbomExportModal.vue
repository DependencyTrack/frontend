<template>
  <b-modal
    v-model="visible"
    no-stacking
    :no-close-on-backdrop="submitting"
    :no-close-on-esc="submitting"
    :title="t('message.export_sboms')"
  >
    <b-form-group
      id="fieldset-sbom-export-scope"
      :label="t('message.projects')"
      :description="scopeDescription"
    >
      <b-form-radio-group
        v-model="scope"
        name="sbom-export-scope"
        :options="scopeOptions"
        stacked
      />
    </b-form-group>
    <b-form-group
      id="fieldset-sbom-export-type"
      :label="t('message.type')"
      label-for="input-sbom-export-type"
      :description="variant === 'VDR' ? t('message.export_vdr_tooltip') : null"
    >
      <b-form-select
        id="input-sbom-export-type"
        v-model="variant"
        :options="variantOptions"
      />
    </b-form-group>
    <b-form-group
      id="fieldset-sbom-export-format"
      :label="t('message.format')"
      label-for="input-sbom-export-format"
      :description="cycloneDx ? null : t('message.sbom_export_csv_description')"
    >
      <b-form-select
        id="input-sbom-export-format"
        v-model="format"
        :options="SBOM_EXPORT_FORMATS"
      />
    </b-form-group>
    <b-form-group
      v-if="cycloneDx"
      id="fieldset-sbom-export-version"
      :label="t('message.cyclonedx_version')"
      label-for="input-sbom-export-version"
    >
      <b-form-select
        id="input-sbom-export-version"
        v-model="specVersion"
        :options="versionOptions"
      />
    </b-form-group>

    <template #footer="{ cancel }">
      <b-button variant="secondary" :disabled="submitting" @click="cancel()">{{
        t('message.cancel')
      }}</b-button>
      <b-button variant="primary" :disabled="!canSubmit" @click="submit()">
        <b-spinner v-if="submitting" small class="me-1"></b-spinner>
        <span v-else class="fa fa-download me-1" aria-hidden="true"></span>
        {{ t('message.export') }}
      </b-button>
    </template>
  </b-modal>
</template>

<script setup>
import axios from 'axios';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { toastr } from '@/plugins/toastr';
import api from '@/shared/api.json';
import common from '@/shared/common';
import { cyclonedxVersionsFor } from '@/shared/cyclonedx';
import {
  hasPermission,
  VIEW_PORTFOLIO,
  VIEW_VULNERABILITY,
  VULNERABILITY_ANALYSIS,
  VULNERABILITY_ANALYSIS_READ,
} from '@/shared/permissions';
import {
  buildCreateSbomExportRequest,
  isCycloneDxFormat,
  MAX_SELECTED_PROJECTS,
  SBOM_EXPORT_FORMATS,
  variantLabels,
} from './sbomExports';

const props = defineProps({
  // Projects selected in the project list.
  projectUuids: { type: Array, default: () => [] },
  // Project filter of the export, as built by toSbomExportFilter.
  filter: { type: Object, default: () => ({}) },
});
const visible = defineModel({ type: Boolean, default: false });

const { t } = useI18n();
const router = useRouter();

const scope = ref('filter');
const variant = ref('INVENTORY');
const format = ref('JSON');
const specVersion = ref(null);
const submitting = ref(false);
// Shown with the filter option, so that exporting the whole portfolio is not a surprise.
const matchingCount = ref(null);

const cycloneDx = computed(() => isCycloneDxFormat(format.value));
const selectedCount = computed(() => props.projectUuids.length);
const tooManySelected = computed(
  () => selectedCount.value > MAX_SELECTED_PROJECTS,
);
const canExportSelection = computed(
  () => selectedCount.value > 0 && !tooManySelected.value,
);
const scopeOptions = computed(() => [
  {
    value: 'selected',
    text: t('message.sbom_export_scope_selected', {
      count: selectedCount.value,
    }),
    disabled: !canExportSelection.value,
  },
  {
    value: 'filter',
    text:
      matchingCount.value === null
        ? t('message.sbom_export_scope_filter')
        : t('message.sbom_export_scope_filter_count', {
            count: matchingCount.value,
          }),
  },
]);
const scopeDescription = computed(() =>
  tooManySelected.value
    ? t('message.sbom_export_selection_limit', { max: MAX_SELECTED_PROJECTS })
    : null,
);

const variantOptions = computed(() => {
  const labels = variantLabels(t);
  const options = [];
  if (hasPermission(VIEW_PORTFOLIO)) {
    options.push({ value: 'INVENTORY', text: labels.INVENTORY });
  }
  if (
    hasPermission([
      VIEW_VULNERABILITY,
      VULNERABILITY_ANALYSIS,
      VULNERABILITY_ANALYSIS_READ,
    ])
  ) {
    options.push({
      value: 'INVENTORY_WITH_VULNERABILITIES',
      text: labels.INVENTORY_WITH_VULNERABILITIES,
    });
    if (cycloneDx.value) {
      options.push({ value: 'VDR', text: labels.VDR });
    }
  }
  return options;
});

const versionOptions = computed(() => [
  { value: null, text: t('message.default') },
  ...cyclonedxVersionsFor(format.value),
]);

const canSubmit = computed(
  () =>
    !submitting.value &&
    variantOptions.value.some((o) => o.value === variant.value) &&
    (scope.value === 'filter' || canExportSelection.value),
);

watch(format, (newFormat) => {
  if (
    specVersion.value &&
    !cyclonedxVersionsFor(newFormat).includes(specVersion.value)
  ) {
    specVersion.value = null;
  }
  // CSV has no VDR. Keep the vulnerabilities rather than leave the dialog without a valid type.
  if (!isCycloneDxFormat(newFormat) && variant.value === 'VDR') {
    variant.value = 'INVENTORY_WITH_VULNERABILITIES';
  }
});

watch(
  visible,
  (isVisible) => {
    if (!isVisible) {
      return;
    }
    scope.value = canExportSelection.value ? 'selected' : 'filter';
    variant.value = 'INVENTORY';
    format.value = 'JSON';
    specVersion.value = null;
    countMatchingProjects();
  },
  { immediate: true },
);

async function countMatchingProjects() {
  matchingCount.value = null;
  const filter = props.filter;
  try {
    const { data } = await axios.get(
      common.setQueryParams(`${api.BASE_URL}/${api.URL_PROJECTS}`, {
        ...filter,
        limit: 1,
      }),
    );
    if (filter !== props.filter || !data.total) {
      return;
    }
    matchingCount.value =
      data.total.type === 'AT_LEAST'
        ? `${data.total.count}+`
        : `${data.total.count}`;
  } catch {
    // The response interceptor already reported the error.
  }
}

async function submit() {
  if (!canSubmit.value) {
    return;
  }
  submitting.value = true;
  try {
    await axios.post(
      `${api.BASE_URL}/${api.URL_SBOM_EXPORTS}`,
      buildCreateSbomExportRequest({
        projectUuids: scope.value === 'selected' ? props.projectUuids : null,
        filter: props.filter,
        variant: variant.value,
        format: format.value,
        specVersion: specVersion.value,
      }),
    );
  } catch {
    // The response interceptor already reported the error.
    return;
  } finally {
    submitting.value = false;
  }
  toastr.s(t('message.sbom_export_created'));
  visible.value = false;
  await router.push({ name: 'SbomExports' });
}
</script>
