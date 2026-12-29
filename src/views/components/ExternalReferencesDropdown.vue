<template>
  <div>
    <b-dropdown
      :size="size"
      class="me-2"
      variant="outline-primary"
      placement="bottom-end"
      :aria-label="$t('message.external_references')"
    >
      <template #button-content>
        <span
          ><i
            class="fa fa-link"
            v-b-tooltip.hover="{ title: $t('message.external_references') }"
          ></i
        ></span>
      </template>
      <template v-for="r in externalReferences" :key="r.url">
        <b-dropdown-text v-if="r.type === 'vcs' && !isVcsLink(r.url)">
          {{ r.url }}
        </b-dropdown-text>
        <b-dropdown-item
          v-else
          target="_blank"
          :href="r.url"
          v-b-tooltip.hover="{ placement: 'left', title: r.url }"
        >
          <i class="fa fa-external-link text-muted"></i>&nbsp;
          <span v-if="typeAcronyms.includes(r.type)" class="text-uppercase">{{
            r.type
          }}</span>
          <span v-else class="text-capitalize">{{ r.type }}</span>
        </b-dropdown-item>
      </template>
    </b-dropdown>
  </div>
</template>

<script>
export default {
  props: {
    externalReferences: Array,
    size: {
      type: String,
      default: 'sm',
    },
  },
  data() {
    return {
      // acronyms should be shown as uppercase letters, other types just be capitalized
      typeAcronyms: ['bom', 'poam', 'vcs'],
    };
  },
  methods: {
    isVcsLink(url) {
      try {
        const { hostname, protocol } = new URL(url);
        // Require the raw href to name a host explicitly. The URL parser can infer one.
        return (
          protocol !== 'scm:' &&
          Boolean(hostname) &&
          url.trim().toLowerCase().startsWith(`${protocol}//`)
        );
      } catch {
        return false;
      }
    },
  },
};
</script>
