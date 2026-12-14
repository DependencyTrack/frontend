<template>
  <b-modal
    v-model="visible"
    size="lg"
    no-stacking
    :title="$t('message.select_license')"
  >
    <bootstrap-table
      ref="table"
      :columns="columns"
      :data="data"
      :options="options"
    >
    </bootstrap-table>
    <template v-slot:footer="{ cancel }">
      <b-button variant="secondary" @click="cancel()">{{
        $t('message.cancel')
      }}</b-button>
      <b-button
        variant="primary"
        @click="$emit('selection', $refs.table.getSelections())"
        >{{ $t('message.select') }}</b-button
      >
    </template>
  </b-modal>
</template>

<script>
import xssFilters from 'xss-filters';
import permissionsMixin from '../../mixins/permissionsMixin';
import modalMixin from '@/mixins/modalMixin';
import common from '../../shared/common';

export default {
  mixins: [permissionsMixin, modalMixin],
  emits: ['selection'],
  data() {
    return {
      columns: [
        {
          field: 'state',
          checkbox: true,
          align: 'center',
        },
        {
          title: this.$t('message.name'),
          field: 'name',
          sortable: true,
          formatter(value) {
            return xssFilters.inHTMLData(common.valueWithDefault(value, ''));
          },
        },
        {
          title: this.$t('message.spdx_license_id'),
          field: 'licenseId',
          sortable: true,
          formatter: (value) => {
            const { href } = this.$router.resolve({
              name: 'License',
              params: { licenseId: value },
            });
            return `<a href="${xssFilters.inDoubleQuotedAttr(href)}">${xssFilters.inHTMLData(value)}</a>`;
          },
        },
      ],
      data: [],
      options: {
        clickToSelect: true,
        search: true,
        showColumns: true,
        showRefresh: true,
        pagination: true,
        silentSort: false,
        sidePagination: 'client',
        queryParamsType: 'pageSize',
        pageList: '[10, 25, 50, 100]',
        pageSize: 10,
        icons: {
          refresh: 'fa-refresh',
        },
        responseHandler: function (res, xhr) {
          res.total = xhr.getResponseHeader('X-Total-Count');
          return res;
        },
        url: `${this.$api.BASE_URL}/${this.$api.URL_LICENSE_CONCISE}`,
      },
    };
  },
};
</script>
