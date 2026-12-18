<template>
  <div>
    <div id="projectsToolbar" class="bs-table-custom-toolbar">
      <b-form-checkbox
        style="margin-left: 1rem; margin-right: 0.5rem"
        id="showInactiveProjects"
        v-model="showInactiveProjects"
        inline
        switch
        ><span class="text-muted">{{
          $t('message.show_inactive_projects')
        }}</span></b-form-checkbox
      >
    </div>
    <bootstrap-table
      ref="table"
      :columns="columns"
      :data="data"
      :options="options"
      @on-load-success="tableLoaded"
      @on-post-body="onPostBody"
    >
    </bootstrap-table>
  </div>
</template>

<script>
import { dependencyGraphLink } from '@/shared/dependencyGraphLink';
import xssFilters from 'xss-filters';
import permissionsMixin from '../../../mixins/permissionsMixin';

export default {
  mixins: [permissionsMixin],
  created() {
    this.options.url = this.apiUrl();
  },
  props: {
    source: String,
    vulnId: String,
    vulnerability: String,
  },
  emits: ['total'],
  data() {
    return {
      showInactiveProjects:
        localStorage &&
        localStorage.getItem('AffectedProjectListShowInactiveProjects') !== null
          ? localStorage.getItem('AffectedProjectListShowInactiveProjects') ===
            'true'
          : false,
      columns: [
        {
          title: this.$t('message.name'),
          field: 'name',
          sortable: true,
          formatter: (value, row) => {
            const url = this.$router.resolve({
              name: 'Project Vulnerability Lookup',
              params: { uuid: row.uuid, vulnerability: this.vulnerability },
            }).href;

            let html = `<a href="${xssFilters.inDoubleQuotedAttr(url)}">${xssFilters.inHTMLData(value)}</a>`;
            if (row.dependencyGraphAvailable) {
              html =
                dependencyGraphLink(
                  this.$router,
                  row.uuid,
                  row.affectedComponentUuids.join('|'),
                ) +
                ' ' +
                html;
            }

            return html;
          },
        },
        {
          title: this.$t('message.version'),
          field: 'version',
          sortable: true,
        },
        {
          title: this.$t('message.active'),
          field: 'active',
          formatter(value) {
            return value === true ? '<i class="fa fa-check-square-o" />' : '';
          },
          align: 'center',
          sortable: true,
        },
      ],
      data: [],
      options: {
        search: true,
        showColumns: true,
        showRefresh: true,
        pagination: true,
        silentSort: false,
        sidePagination: 'server',
        queryParamsType: 'pageSize',
        pageList: '[10, 25, 50, 100]',
        pageSize: 10,
        toolbar: '#projectsToolbar',
        icons: {
          refresh: 'fa-refresh',
        },
        responseHandler: function (res, xhr) {
          res.total = xhr.getResponseHeader('X-Total-Count');
          return res;
        },
      },
    };
  },
  methods: {
    apiUrl: function () {
      let url = `${this.$api.BASE_URL}/${this.$api.URL_VULNERABILITY}/source/${this.source}/vuln/${encodeURIComponent(this.vulnId)}/projects`;
      if (this.showInactiveProjects === undefined) {
        url += '?excludeInactive=true';
      } else {
        url += '?excludeInactive=' + !this.showInactiveProjects;
      }
      return url;
    },
    tableLoaded: function (data) {
      if (data && data.total !== undefined) {
        this.$emit('total', data.total);
      } else {
        this.$emit('total', '?');
      }
    },
    refreshTable: function () {
      this.$refs.table.refresh({
        url: this.apiUrl(),
        silent: true,
        pageNumber: 1,
      });
    },
    onPostBody: function () {
      this.$refs.table.hideLoading();
    },
  },
  watch: {
    showInactiveProjects() {
      if (localStorage) {
        localStorage.setItem(
          'AffectedProjectListShowInactiveProjects',
          this.showInactiveProjects.toString(),
        );
      }
      this.$refs.table.showLoading();
      this.currentPage = 1;
      this.refreshTable();
    },
    vulnId() {
      // update url when vulnId changes, will trigger table refresh
      this.$refs.table.refreshOptions({ ...this.options, url: this.apiUrl() });
    },
  },
};
</script>
