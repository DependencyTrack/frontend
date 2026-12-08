<template>
  <div>
    <token-paginated-table
      ref="table"
      :base-url="tableBaseUrl"
      :columns="columns"
      :options="tableOptions"
      page-size-storage-key="ProjectBomHistoryPageSize"
    />
  </div>
</template>

<script>
import xssFilters from 'xss-filters';
import common from '@/shared/common';
import TokenPaginatedTable from '@/views/components/TokenPaginatedTable.vue';

export default {
  components: {
    TokenPaginatedTable,
  },
  props: {
    uuid: String,
  },
  data() {
    return {
      columns: [
        {
          title: this.$t('message.imported'),
          field: 'imported_at',
          formatter(value) {
            return value ? common.formatTimestamp(value, true) : '-';
          },
        },
        {
          title: this.$t('message.bom_format'),
          field: 'bom_format',
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.spec_version'),
          field: 'spec_version',
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.serial_number'),
          field: 'serial_number',
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.bom_version'),
          field: 'bom_version',
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.actions'),
          align: 'center',
          formatter: (_, row) => {
            const title = row.content_available
              ? this.$t('message.download')
              : this.$t('message.original_bom_not_retained_for_import');
            return `
              <button class="btn btn-sm btn-outline-primary action-btn" title=${JSON.stringify(title)} ${!row.content_available ? 'disabled' : ''}>
                <i class="fa fa-download"></i>
              </button>
            `;
          },
          events: {
            'click .action-btn': (_event, _value, row) => {
              this.download(row);
            },
          },
        },
      ],
      tableOptions: {},
    };
  },
  computed: {
    tableBaseUrl() {
      return `${this.$api.BASE_URL}/api/v2/projects/${this.uuid}/boms`;
    },
  },
  methods: {
    download(row) {
      common
        .downloadAttachment(
          this.axios,
          `${this.$api.BASE_URL}/api/v2/projects/${this.uuid}/boms/${row.uuid}/content`,
          undefined,
          row.media_type === 'application/vnd.cyclonedx+xml'
            ? 'bom.xml'
            : 'bom.json',
          { validateStatus: (status) => status === 200 || status === 404 },
        )
        .then((response) => {
          if (response.status === 404) {
            this.$toastr.w(this.$t('message.original_bom_no_longer_available'));
            this.$refs.table.refreshCurrentPage();
          }
        });
    },
  },
};
</script>
