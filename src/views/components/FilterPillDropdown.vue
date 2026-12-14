<template>
  <div :class="['filter-pill-wrapper', { 'filter-pill-active': hasFilter }]">
    <b-dropdown
      :id="`filter-pill-${fieldName}`"
      class="filter-pill"
      ref="dropdown"
      size="sm"
      variant="outline-primary"
      no-caret
      @show="$emit('show', $event)"
      @shown="focusFirstControl"
      @hide="onDropdownHide"
    >
      <template #button-content>
        <div class="d-flex align-items-center" v-if="!hasFilter">
          <span
            v-if="icon"
            :class="['fa', icon, 'me-1']"
            aria-hidden="true"
          ></span>
          {{ fieldLabel }}
        </div>
        <div class="filter-pill-segments" v-else>
          <span class="filter-pill-segment filter-pill-segment-field">
            <span
              v-if="icon"
              :class="['fa', icon, 'me-1']"
              aria-hidden="true"
            ></span>
            {{ fieldLabel }}
          </span>
          <span class="filter-pill-segment filter-pill-segment-value">
            <slot name="value"></slot>
          </span>
        </div>
      </template>
      <b-dropdown-form
        class="filter-pill-form"
        @submit.stop.prevent
        @click.stop
      >
        <div class="filter-pill-body" ref="body" @keyup.enter="onEnter">
          <slot></slot>
        </div>
        <div class="filter-pill-footer" v-if="!autoApply">
          <b-link class="filter-pill-footer-clear" @click.prevent="clear">{{
            $t('message.clear')
          }}</b-link>
          <b-button
            variant="primary"
            size="sm"
            :disabled="applyDisabled"
            @click="$emit('apply')"
            >{{ $t('message.apply') }}
          </b-button>
        </div>
      </b-dropdown-form>
    </b-dropdown>
    <button
      v-if="hasFilter"
      class="filter-pill-clear"
      type="button"
      :title="$t('message.clear')"
      :aria-label="$t('message.clear') + ' ' + fieldLabel"
      @click="clear"
    >
      <span class="fa fa-times-circle" aria-hidden="true"></span>
    </button>
  </div>
</template>

<script>
export default {
  name: 'FilterPillDropdown',
  props: {
    fieldName: {
      type: String,
      required: true,
    },
    fieldLabel: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
      default: null,
    },
    hasFilter: {
      type: Boolean,
      required: true,
    },
    // Disables the footer's apply button. Ignored when `autoApply` is set.
    applyDisabled: {
      type: Boolean,
      default: false,
    },
    // For pills whose control commits on change, such as a single-choice
    // list. Hides the footer, leaving the pill's own button to clear.
    autoApply: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['show', 'clear', 'apply', 'dismiss', 'hide'],
  inject: {
    restoreFilterFocus: { default: () => () => {} },
  },
  beforeUnmount() {
    this._destroying = true;
  },
  methods: {
    open() {
      this.$refs.dropdown.show();
    },
    hide() {
      this.$refs.dropdown.hide();
    },
    onDropdownHide() {
      // Focus outside means the user clicked elsewhere, and keeps it there.
      const hadFocus = this.$el.contains(document.activeElement);
      // Pills apply and then hide in one tick, so `hasFilter` is stale until the next render.
      this.$nextTick(() => {
        if (!this.hasFilter && !this._destroying) {
          this.$emit('dismiss');
          if (hadFocus) {
            this.restoreFilterFocus();
          }
        }
      });
      this.$emit('hide');
    },
    clear() {
      this.$emit('clear');
      this.restoreFilterFocus();
    },
    onEnter(event) {
      // Links and buttons handle Enter themselves. Applying as well would
      // close the dropdown immediately after they run.
      const tag = event.target && event.target.tagName;
      if (tag === 'A' || tag === 'BUTTON') {
        return;
      }
      if (this.autoApply || this.applyDisabled) {
        return;
      }
      this.$emit('apply');
    },
    // Never focus a radio or checkbox. Arrow keys move *and* commit a radio
    // selection, so an auto-apply pill would fire as soon as a keyboard user
    // browsed its options. Free text beats a select regardless of DOM order.
    focusFirstControl() {
      const body = this.$refs.body;
      if (!body) {
        return;
      }
      const control =
        body.querySelector(
          'input:not([type="radio"]):not([type="checkbox"]):not([disabled])',
        ) || body.querySelector('select:not([disabled])');
      if (control) {
        control.focus();
      }
    },
  },
};
</script>

<style scoped src="./filter-pill.css"></style>
