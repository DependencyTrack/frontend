<template>
  <div :id="toolbarId" class="filter-bar">
    <div
      class="filter-pills"
      role="toolbar"
      :aria-label="$t('message.filters')"
    >
      <b-dropdown
        v-if="$slots.default"
        :disabled="addFilterOptions.length === 0"
        size="sm"
        variant="outline-primary"
        class="btn-more-filters"
        no-caret
      >
        <template #button-content>
          <span class="fa fa-filter" aria-hidden="true"></span>
          {{ $t('message.add_filter') }}
        </template>
        <b-dropdown-item
          v-for="filter in addFilterOptions"
          :key="filter.name"
          :title="filter.description || null"
          @click="$emit('show-filter', filter.name)"
          ><span :class="['fa', filter.icon, 'me-2']" aria-hidden="true"></span
          >{{ filter.label }}</b-dropdown-item
        >
      </b-dropdown>
      <component
        :is="pill.vnode"
        v-for="pill in orderedPills()"
        :key="pill.key"
      />
      <b-button
        v-show="activeFilterCount >= 2"
        size="sm"
        variant="outline-danger"
        class="btn-clear-all-filters"
        @click="clearAll"
      >
        <span class="fa fa-remove" aria-hidden="true"></span>
        {{ $t('message.clear_all') }}
      </b-button>
    </div>
    <div v-if="$slots.actions" class="filter-bar-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script>
import { Comment, Fragment } from 'vue';

const flatten = (vnodes) =>
  vnodes.flatMap((vnode) =>
    vnode.type === Fragment ? flatten(vnode.children) : [vnode],
  );

export default {
  name: 'FilterBar',
  props: {
    // Rendered as the element id so bootstrap-table's `toolbar` option can
    // adopt the bar. Omit when the bar is nested inside another toolbar.
    toolbarId: {
      type: String,
      default: null,
    },
    addFilterOptions: {
      type: Array,
      default: () => [],
    },
    activeFilterCount: {
      type: Number,
      default: 0,
    },
  },
  emits: ['show-filter', 'clear-all'],
  provide() {
    return {
      restoreFilterFocus: this.restoreFocus,
    };
  },
  created() {
    this.pillCount = 0;
    this.pillPositions = new Map();
  },
  methods: {
    // Renders pills in the order they appeared, so a new filter lands at the end
    // instead of at its place in the view's template.
    orderedPills() {
      const pills = flatten(this.$slots.default?.() ?? [])
        .filter((vnode) => vnode.type !== Comment)
        .map((vnode) => ({
          vnode,
          key: vnode.props?.['field-name'] ?? vnode.props?.fieldName,
        }));
      const keys = new Set(pills.map((pill) => pill.key));
      for (const key of this.pillPositions.keys()) {
        if (!keys.has(key)) this.pillPositions.delete(key);
      }
      for (const key of keys) {
        if (!this.pillPositions.has(key)) {
          this.pillPositions.set(key, ++this.pillCount);
        }
      }
      return pills.sort(
        (a, b) => this.pillPositions.get(a.key) - this.pillPositions.get(b.key),
      );
    },
    clearAll() {
      this.$emit('clear-all');
      this.restoreFocus();
    },
    // A pill that goes away takes focus with it, which drops it to the body.
    restoreFocus() {
      this.$nextTick(this.focusAddFilter);
    },
    focusAddFilter() {
      this.$el.querySelector('.btn-more-filters button')?.focus();
    },
  },
};
</script>

<style scoped src="./filter-pills.css"></style>
