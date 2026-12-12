<template>
  <div>
    <!--
    For some reason, this has to be here. If the bootstrap-table is the only element in the template and the
    dropdown for version is changes, the table will not update. For whatever reason, adding the toolbar fixes it.
    -->
    <filter-bar
      toolbar-id="findingsToolbar"
      :add-filter-options="addFilterOptions"
      :active-filter-count="activeFilterCount"
      @show-filter="showFilter"
      @clear-all="clearAllFilters"
    >
      <boolean-filter-pill
        v-if="isFilterVisible('showSuppressedFindings')"
        :field-label="$t('message.show_suppressed_findings')"
        field-name="showSuppressedFindings"
        icon="fa-eye"
        v-model="showSuppressedFindings"
      />
      <boolean-filter-pill
        v-if="isFilterVisible('showKevOnly')"
        :field-label="$t('message.kev')"
        field-name="showKevOnly"
        icon="fa-crosshairs"
        v-model="showKevOnly"
      />
      <numeric-range-filter-pill
        v-if="isFilterVisible('epss')"
        ref="filter_epss"
        :field-label="$t('message.epss_percent')"
        field-name="epss"
        icon="fa-percent"
        :min="0"
        :max="100"
        :step="0.01"
        v-model="epssFilter"
        @dismiss="onFilterDismiss('epss')"
      />
    </filter-bar>

    <div class="audit-table" @click="onTableClick" @keydown="onTableKeydown">
      <bootstrap-table
        ref="table"
        :columns="columns"
        :data="data"
        :options="options"
        @on-load-success="tableLoaded"
        @on-pre-body="rememberAuditFocus"
        @on-post-body="markAuditRow()"
      >
      </bootstrap-table>
    </div>
    <audit-drawer
      ref="auditDrawer"
      :title="auditTitle"
      :link="findingLink"
      @change="onAuditChange"
      @closed="onAuditClosed"
      @saved="onAuditSaved"
    >
      <template #default="{ row }">
        <finding-audit :key="row.matrix" :finding="row" :project-uuid="uuid" />
      </template>
    </audit-drawer>
  </div>
</template>

<script>
import $ from 'jquery';
import xssFilters from 'xss-filters';

import common from '@/shared/common';
import { formatComponentVersion } from '@/shared/componentVersion';
import { formatEpss, percentToFraction } from '@/shared/epss';
import {
  applyTotalCountHeaders,
  loadUserPreferencesForBootstrapTable,
} from '@/shared/utils';
import auditDrawerMixin from '@/mixins/auditDrawerMixin';
import bootstrapTableMixin from '@/mixins/bootstrapTableMixin';
import filterPillsMixin from '@/mixins/filterPillsMixin';
import FindingAudit from './FindingAudit.vue';
import AuditDrawer from '@/views/components/AuditDrawer.vue';
import FilterBar from '@/views/components/FilterBar.vue';
import BooleanFilterPill from '@/views/components/BooleanFilterPill.vue';
import NumericRangeFilterPill from '@/views/components/NumericRangeFilterPill.vue';
import KevCell from '@/views/components/KevCell.vue';

function formatScore(value) {
  return Number.isFinite(value) ? value.toFixed(1) : null;
}

export default {
  props: {
    uuid: String,
  },
  mixins: [auditDrawerMixin, bootstrapTableMixin, filterPillsMixin],
  components: {
    AuditDrawer,
    FilterBar,
    FindingAudit,
    BooleanFilterPill,
    NumericRangeFilterPill,
  },
  beforeCreate() {
    const { component, vulnerability } = this.$route.query;
    this.initialSearchText =
      component && vulnerability
        ? `${component}:${vulnerability}`
        : this.$route.params.vulnerability;
  },
  created() {
    this.options.url = this.apiUrl();
    this.openLinkedFinding();
  },
  data() {
    const formatAnalysisState = common.makeAnalysisStateLabelFormatter(this);
    return {
      showSuppressedFindings:
        !!localStorage &&
        localStorage.getItem('ProjectFindingsShowSuppressedFindings') ===
          'true',
      showKevOnly:
        !!localStorage &&
        localStorage.getItem('ProjectFindingsShowKevOnly') === 'true',
      epssFilter: JSON.parse(
        localStorage?.getItem('ProjectFindingsEpssFilter') ?? 'null',
      ),
      booleanFilters: ['showSuppressedFindings', 'showKevOnly'],
      columns: [
        {
          title: this.$t('message.component'),
          field: 'component.name',
          sortable: true,
          formatter: (value, row) => {
            let url = xssFilters.uriInUnQuotedAttr(
              '../../../components/' + row.component.uuid,
            );
            let dependencyGraphUrl = xssFilters.uriInUnQuotedAttr(
              '../../../projects/' +
                this.uuid +
                '/dependencyGraph/' +
                row.component.uuid,
            );
            return (
              `<a href="${dependencyGraphUrl}"><i class="fa fa-sitemap" aria-hidden="true" style="float:right; padding-top: 4px; cursor:pointer" data-bs-toggle="tooltip" data-bs-placement="bottom" title="Show in dependency graph"></i></a> ` +
              `<a href="${url}">${xssFilters.inHTMLData(value)}</a>` +
              ' ' +
              formatComponentVersion(
                row.component.version,
                row.component.latestVersion,
                this.$t,
              )
            );
          },
        },
        {
          title: this.$t('message.group'),
          field: 'component.group',
          sortable: true,
          visible: false,
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.vulnerability'),
          field: 'vulnerability.vulnId',
          sortable: true,
          formatter(value, row) {
            let url = xssFilters.uriInUnQuotedAttr(
              '../../../vulnerabilities/' +
                row.vulnerability.source +
                '/' +
                encodeURIComponent(value),
            );
            return (
              common.formatSourceLabel(row.vulnerability.source) +
              ` <a href="${url}">${xssFilters.inHTMLData(value)}</a>`
            );
          },
        },
        {
          title: this.$t('message.aliases'),
          field: 'vulnerability.aliases',
          visible: false,
          formatter(value, row) {
            if (typeof value !== 'undefined') {
              let label = '';
              const aliases = common.resolveVulnAliases(
                row.vulnerability.source,
                value,
              );
              for (let i = 0; i < aliases.length; i++) {
                let alias = aliases[i];
                let url = xssFilters.uriInUnQuotedAttr(
                  '../../../vulnerabilities/' +
                    alias.source +
                    '/' +
                    encodeURIComponent(alias.vulnId),
                );
                label +=
                  common.formatSourceLabel(alias.source) +
                  ` <a href="${url}">${xssFilters.inHTMLData(
                    alias.vulnId,
                  )}</a>`;
                if (i < aliases.length - 1) label += '<br/><br/>';
              }
              return label;
            }
          },
        },
        {
          title: this.$t('message.cwe'),
          field: 'vulnerability.cwes',
          sortable: true,
          visible: false,
          formatter(value) {
            if (typeof value !== 'undefined') {
              let label = '';
              for (let i = 0; i < value.length; i++) {
                label += common.formatCweShortLabel(
                  value[i].cweId,
                  value[i].name,
                );
                if (i < value.length - 1) label += ', ';
              }
              return label;
            }
          },
        },
        {
          title: this.$t('message.severity'),
          field: 'vulnerability.severity',
          sortName: 'vulnerability.severity',
          sortable: true,
          formatter(value) {
            if (typeof value !== 'undefined') {
              return common.formatSeverityLabel(value);
            }
          },
        },
        {
          title: this.$t('message.cvss_v2'),
          field: 'vulnerability.cvssV2BaseScore',
          sortable: true,
          visible: false,
          formatter: formatScore,
        },
        {
          title: this.$t('message.cvss_v3'),
          field: 'vulnerability.cvssV3BaseScore',
          sortable: true,
          visible: false,
          formatter: formatScore,
        },
        {
          title: this.$t('message.cvss_v4'),
          field: 'vulnerability.cvssV4Score',
          sortable: true,
          visible: false,
          formatter: formatScore,
        },
        {
          title: this.$t('message.kev'),
          field: 'vulnerability.isKev',
          sortable: false,
          class: 'tight',
          formatter: (value, row) => {
            if (value !== true) {
              return '';
            }
            return this.cell(KevCell, {
              source: row.vulnerability.source,
              vulnId: row.vulnerability.vulnId,
            });
          },
        },
        {
          title: this.$t('message.epss'),
          field: 'vulnerability.epssScore',
          sortable: true,
          formatter: (value, row) => {
            const epss = formatEpss(
              value,
              row.vulnerability.epssPercentile,
              this.$t,
              this.$i18n.locale,
            );
            if (epss == null) {
              return null;
            }
            const score = xssFilters.inHTMLData(epss.score);
            if (epss.percentile == null) {
              return score;
            }
            const short = xssFilters.inHTMLData(epss.percentile.short);
            const long = xssFilters.inHTMLData(epss.percentile.long);
            const title = xssFilters.inDoubleQuotedAttr(epss.percentile.long);
            return `${score} <span data-bs-toggle="tooltip" data-bs-placement="bottom" title="${title}" aria-hidden="true">(${short})</span><span class="visually-hidden">(${long})</span>`;
          },
        },
        {
          title: this.$t('message.analyzer'),
          field: 'attribution.analyzerIdentity',
          sortable: true,
          formatter(_value, row) {
            return common.formatAnalyzerLabel(
              row.attribution.analyzerIdentity,
              row.vulnerability.source,
              row.vulnerability.vulnId,
              row.attribution.referenceUrl,
            );
          },
        },
        {
          title: this.$t('message.attributed_on'),
          field: 'attribution.attributedOn',
          sortable: true,
          formatter(value) {
            return xssFilters.inHTMLData(common.formatTimestamp(value));
          },
        },
        {
          title: this.$t('message.analysis'),
          field: 'analysis.state',
          sortable: true,
          formatter: (value, row) => {
            const label = formatAnalysisState(value);
            if (label == null) {
              return null;
            }
            const state = xssFilters.inHTMLData(label);
            if (row.analysis?.isSuppressed !== true) {
              return state;
            }
            const suppressed = xssFilters.inDoubleQuotedAttr(
              this.$t('message.suppressed'),
            );
            return `${state} <span class="fa fa-eye-slash text-muted" role="img" aria-label="${suppressed}" title="${suppressed}"></span>`;
          },
        },
        {
          title: this.$t('message.suppressed'),
          field: 'analysis.isSuppressed',
          sortable: true,
          visible: false,
          class: 'tight',
          formatter(value) {
            return value === true ? '<i class="fa fa-check-square-o" />' : '';
          },
        },
        {
          title: this.$t('message.matrix'),
          field: 'matrix',
          sortable: true,
          visible: false,
        },
      ],
      data: [],
      options: {
        uniqueId: 'matrix',
        rowAttributes: (row) => {
          const attributes = this.auditRowAttributes(row);
          if (row.analysis?.isSuppressed === true) {
            attributes['aria-label'] += `, ${this.$t('message.suppressed')}`;
          }
          return attributes;
        },
        rowStyle: (row) =>
          row.analysis?.isSuppressed === true
            ? { classes: 'finding-suppressed' }
            : {},
        onPostBody: () => {
          this.mountCells();
          this.initializeTooltips();
        },
        search: true,
        showColumns: true,
        showRefresh: true,
        pagination: true,
        silentSort: false,
        sidePagination: 'server',
        toolbar: '#findingsToolbar',
        queryParamsType: 'pageSize',
        pageList: '[10, 25, 50, 100]',
        pageSize:
          localStorage &&
          localStorage.getItem('ProjectFindingsPageSize') !== null
            ? Number(localStorage.getItem('ProjectFindingsPageSize'))
            : 10,
        sortName:
          localStorage &&
          localStorage.getItem('ProjectFindingsSortName') !== null
            ? localStorage.getItem('ProjectFindingsSortName')
            : undefined,
        sortOrder:
          localStorage &&
          localStorage.getItem('ProjectFindingsSortOrder') !== null
            ? localStorage.getItem('ProjectFindingsSortOrder')
            : undefined,
        searchText: this.initialSearchText,
        icons: {
          refresh: 'fa-refresh',
        },
        responseHandler: function (res, xhr) {
          return applyTotalCountHeaders(res, xhr, this);
        },
        onPageChange: (_number, size) => {
          if (localStorage) {
            localStorage.setItem('ProjectFindingsPageSize', size.toString());
          }
        },
        onColumnSwitch: (field, checked) => {
          if (localStorage) {
            localStorage.setItem(
              'ProjectFindingsShow' + common.capitalize(field),
              checked.toString(),
            );
          }
        },
        onSort: (name, order) => {
          if (localStorage) {
            localStorage.setItem('ProjectFindingsSortName', name);
            localStorage.setItem('ProjectFindingsSortOrder', order);
          }
        },
      },
    };
  },
  methods: {
    auditTitle(row) {
      return common.auditTitle(row.vulnerability.vulnId, row.component);
    },
    apiUrl: function () {
      const url = `${this.$api.BASE_URL}/${this.$api.URL_FINDING}/project/${this.uuid}`;
      return common.setQueryParams(url, {
        suppressed: this.showSuppressedFindings === true,
        isKev: this.showKevOnly === true ? true : null,
        epssFrom: percentToFraction(this.epssFilter?.from),
        epssTo: percentToFraction(this.epssFilter?.to),
        totalCount: 'BOUNDED',
      });
    },
    findingRoute(row) {
      return {
        path: `/projects/${this.uuid}/findings`,
        query: {
          component: row.component.uuid,
          vulnerability: row.vulnerability.uuid,
        },
      };
    },
    findingLink(row) {
      return this.auditLink(this.findingRoute(row));
    },
    onAuditChange(row) {
      this.markAuditRow(true);
      this.$router.replace({ query: this.findingRoute(row).query });
    },
    onAuditClosed(row) {
      this.focusAuditRow(row);
      if (this.$route.query.vulnerability) {
        this.$router.replace({ query: {} });
      }
    },
    async openLinkedFinding() {
      const { component, vulnerability } = this.$route.query;
      if (!component || !vulnerability) {
        return;
      }
      const searchText = `${component}:${vulnerability}`;
      const response = await this.axios.get(
        `${this.$api.BASE_URL}/${this.$api.URL_FINDING}/project/${this.uuid}`,
        { params: { searchText, suppressed: true } },
      );
      const finding = response.data.find(
        (f) => f.matrix === `${this.uuid}:${searchText}`,
      );
      if (finding) {
        this.$refs.auditDrawer.open([finding], 0);
      }
    },
    refreshTable: function () {
      this.$refs.table.refresh({
        url: this.apiUrl(),
        pageNumber: 1,
      });
    },
    tableLoaded: function () {
      loadUserPreferencesForBootstrapTable(
        this,
        'ProjectFindings',
        this.$refs.table.columns,
      );
      if (
        !this.deepLinkChecked &&
        this.$route.params.vulnerability &&
        this.$refs.table.getData().length === 1
      ) {
        // Open a deep-linked finding only when it is the sole match,
        // so further matches stay noticeable.
        this.openAudit(0);
      }
      this.deepLinkChecked = true;
    },
    persistFilter: function (key, value) {
      if (localStorage) {
        localStorage.setItem(key, value.toString());
      }
    },
    initializeTooltips: function () {
      $('[data-bs-toggle="tooltip"]').tooltip({
        trigger: 'hover',
      });
    },
  },
  computed: {
    allFilterDefs() {
      return [
        {
          name: 'showKevOnly',
          label: this.$t('message.kev'),
          icon: 'fa-crosshairs',
        },
        {
          name: 'epss',
          label: this.$t('message.epss_percent'),
          icon: 'fa-percent',
        },
        {
          name: 'showSuppressedFindings',
          label: this.$t('message.show_suppressed_findings'),
          icon: 'fa-eye',
        },
      ];
    },
  },
  watch: {
    showSuppressedFindings(value) {
      this.persistFilter('ProjectFindingsShowSuppressedFindings', value);
    },
    showKevOnly(value) {
      this.persistFilter('ProjectFindingsShowKevOnly', value);
    },
    epssFilter(value) {
      this.persistFilter('ProjectFindingsEpssFilter', JSON.stringify(value));
    },
  },
};
</script>

<style scoped>
.audit-table :deep(.finding-suppressed > td) {
  --bs-table-color: var(--bs-secondary-color);
}
</style>
