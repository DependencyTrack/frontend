<template>
  <b-card no-body :header="header">
    <b-card-body>
      <p>{{ $t('admin.bom_formats_desc') }}</p>
      <b-form-group
        :label="$t('admin.bom_formats')"
        label-size="lg"
        label-class="fw-bold pt-0 mb-2"
      >
        <b-form-checkbox v-model="isCycloneDXEnabled" switch>{{
          $t('admin.enable_bom_cyclonedx')
        }}</b-form-checkbox>
      </b-form-group>
      <b-form-group
        :label="$t('admin.original_bom_retention')"
        label-size="lg"
        label-class="fw-bold pt-0 mb-2"
      >
        <b-form-checkbox v-model="isOriginalBomRetentionEnabled" switch>{{
          $t('admin.retain_original_boms')
        }}</b-form-checkbox>
        <b-form-text>
          {{ $t('admin.original_bom_retention_help') }}
        </b-form-text>
        <div v-if="isOriginalBomRetentionEnabled" class="mt-3">
          <b-form-group
            :label="$t('admin.original_bom_retention_policy')"
            label-for="originalBomRetentionPolicy"
          >
            <b-form-select
              id="originalBomRetentionPolicy"
              v-model="originalBomRetentionPolicy"
              :options="originalBomRetentionPolicyOptions"
            />
            <b-form-text>
              {{ $t('admin.original_bom_retention_policy_help') }}
            </b-form-text>
          </b-form-group>
          <b-form-group
            v-if="isOriginalBomExpirationDaysShown"
            :label="$t('admin.original_bom_expiration_days')"
            label-for="originalBomExpirationDays"
            :invalid-feedback="
              $t('admin.original_bom_expiration_days_invalid', {
                min: minOriginalBomExpirationDays,
                max: maxOriginalBomExpirationDays,
              })
            "
            :state="originalBomExpirationDaysState"
          >
            <b-form-input
              id="originalBomExpirationDays"
              v-model.number="originalBomExpirationDays"
              type="number"
              :min="minOriginalBomExpirationDays"
              :max="maxOriginalBomExpirationDays"
              step="1"
              :state="originalBomExpirationDaysState"
            />
            <b-form-text>
              {{
                $t('admin.original_bom_expiration_days_help', {
                  min: minOriginalBomExpirationDays,
                  max: maxOriginalBomExpirationDays,
                })
              }}
            </b-form-text>
          </b-form-group>
        </div>
      </b-form-group>
      <b-form-group
        :label="$t('admin.bom_validation')"
        label-size="lg"
        label-class="fw-bold pt-0 mb-2"
      >
        <b-form-group
          :label="$t('admin.bom_validation_mode')"
          label-for="bomValidationModeRadio"
        >
          <b-form-radio-group
            id="bomValidationModeRadio"
            v-model="bomValidationMode"
          >
            <b-input-group class="mb-2">
              <b-input-group-text class="justify-content w-25">
                <b-form-radio value="ENABLED">{{
                  $t('admin.enabled')
                }}</b-form-radio>
              </b-input-group-text>
            </b-input-group>
            <b-input-group class="mb-2">
              <b-input-group-text class="justify-content w-25">
                <b-form-radio value="DISABLED">{{
                  $t('admin.disabled')
                }}</b-form-radio>
              </b-input-group-text>
            </b-input-group>
            <b-input-group class="mb-2">
              <b-input-group-text class="justify-content w-25">
                <b-form-radio value="ENABLED_FOR_TAGS">{{
                  $t('admin.enabled_for_tags')
                }}</b-form-radio>
              </b-input-group-text>
              <tags-input
                id="bomValidationTagsInclusive"
                v-model="bomValidationTagsInclusive"
                :placeholder="$t('message.add_tag')"
                class="text-lowercase"
              />
            </b-input-group>
            <b-input-group class="mb-2">
              <b-input-group-text class="justify-content w-25">
                <b-form-radio value="DISABLED_FOR_TAGS">{{
                  $t('admin.disabled_for_tags')
                }}</b-form-radio>
              </b-input-group-text>
              <tags-input
                id="bomValidationTagsExclusive"
                v-model="bomValidationTagsExclusive"
                :placeholder="$t('message.add_tag')"
                class="text-lowercase"
              />
            </b-input-group>
          </b-form-radio-group>
        </b-form-group>
      </b-form-group>
    </b-card-body>
    <b-card-footer>
      <b-button
        variant="primary"
        class="px-4"
        :disabled="!savedOriginalBomRetention || !isValid"
        @click="saveChanges"
        >{{ $t('message.update') }}</b-button
      >
    </b-card-footer>
  </b-card>
</template>

<script>
import common from '../../../shared/common';
import TagsInput from '../../../forms/TagsInput.vue';
import configPropertyMixin from '../mixins/configPropertyMixin';

const MIN_ORIGINAL_BOM_EXPIRATION_DAYS = 1;
const MAX_ORIGINAL_BOM_EXPIRATION_DAYS = 1825;

export default {
  mixins: [configPropertyMixin],
  props: {
    header: String,
  },
  components: {
    TagsInput,
  },
  data() {
    return {
      isCycloneDXEnabled: false,
      isOriginalBomRetentionEnabled: false,
      originalBomRetentionPolicy: 'LATEST_ONLY',
      originalBomExpirationDays: 90,
      minOriginalBomExpirationDays: MIN_ORIGINAL_BOM_EXPIRATION_DAYS,
      maxOriginalBomExpirationDays: MAX_ORIGINAL_BOM_EXPIRATION_DAYS,
      savedOriginalBomRetention: null,
      bomValidationMode: '',
      bomValidationTagsExclusive: [],
      bomValidationTagsInclusive: [],
    };
  },
  computed: {
    originalBomRetentionPolicyOptions() {
      return [
        {
          value: 'LATEST_ONLY',
          text: this.$t('admin.original_bom_retention_latest_only'),
        },
        {
          value: 'AGE_BASED',
          text: this.$t('admin.original_bom_retention_age_based'),
        },
      ];
    },
    isOriginalBomExpirationDaysShown() {
      return (
        this.isOriginalBomRetentionEnabled &&
        this.originalBomRetentionPolicy === 'AGE_BASED'
      );
    },
    isOriginalBomExpirationDaysValid() {
      const days = this.originalBomExpirationDays;
      return (
        Number.isInteger(days) &&
        days >= MIN_ORIGINAL_BOM_EXPIRATION_DAYS &&
        days <= MAX_ORIGINAL_BOM_EXPIRATION_DAYS
      );
    },
    originalBomExpirationDaysState() {
      return this.isOriginalBomExpirationDaysValid ? null : false;
    },
    isValid() {
      return (
        !this.isOriginalBomExpirationDaysShown ||
        this.isOriginalBomExpirationDaysValid
      );
    },
    originalBomRetention() {
      return {
        enabled: this.isOriginalBomRetentionEnabled,
        policy: this.originalBomRetentionPolicy,
        days: this.originalBomExpirationDays,
      };
    },
  },
  methods: {
    canDeleteRetainedOriginalBoms() {
      const saved = this.savedOriginalBomRetention;
      const current = this.originalBomRetention;
      const isAgeBased = (retention) =>
        retention.enabled && retention.policy === 'AGE_BASED';

      if (saved.enabled && !current.enabled) {
        return true;
      }
      if (
        isAgeBased(saved) &&
        current.enabled &&
        current.policy === 'LATEST_ONLY'
      ) {
        return true;
      }
      if (isAgeBased(current)) {
        return !isAgeBased(saved) || current.days < saved.days;
      }
      return false;
    },
    saveChanges: async function () {
      if (this.canDeleteRetainedOriginalBoms()) {
        const confirmed = await this.$confirm(
          this.$t('admin.original_bom_retention_confirm_message'),
          {
            title: this.$t('admin.maintenance_destructive_confirm_title'),
            size: 'md',
            okVariant: 'danger',
            okTitle: this.$t('message.update'),
            cancelTitle: this.$t('message.cancel'),
            centered: true,
          },
        );
        if (!confirmed) return;
      }

      const success = await this.updateConfigProperties(
        [
          {
            groupName: 'artifact',
            propertyName: 'cyclonedx.enabled',
            propertyValue: this.isCycloneDXEnabled,
          },
          {
            groupName: 'artifact',
            propertyName: 'bom.original.retention.enabled',
            propertyValue: this.isOriginalBomRetentionEnabled,
          },
          {
            groupName: 'artifact',
            propertyName: 'bom.original.retention.policy',
            propertyValue: this.originalBomRetentionPolicy,
          },
          {
            groupName: 'artifact',
            propertyName: 'bom.original.expiration.days',
            propertyValue: this.isOriginalBomExpirationDaysShown
              ? String(this.originalBomExpirationDays)
              : null,
          },
          {
            groupName: 'artifact',
            propertyName: 'bom.validation.mode',
            propertyValue: this.bomValidationMode,
          },
          {
            groupName: 'artifact',
            propertyName: 'bom.validation.tags.exclusive',
            propertyValue: JSON.stringify(this.bomValidationTagsExclusive),
          },
          {
            groupName: 'artifact',
            propertyName: 'bom.validation.tags.inclusive',
            propertyValue: JSON.stringify(this.bomValidationTagsInclusive),
          },
        ].filter(
          (prop) =>
            prop.propertyValue !== null ||
            prop.propertyName !== 'bom.original.expiration.days',
        ),
      );
      if (success) {
        this.savedOriginalBomRetention = { ...this.originalBomRetention };
      }
    },
  },
  created() {
    this.axios.get(this.configUrl).then((response) => {
      let configItems = response.data.filter(function (item) {
        return item.groupName === 'artifact';
      });
      for (let i = 0; i < configItems.length; i++) {
        let item = configItems[i];
        switch (item.propertyName) {
          case 'cyclonedx.enabled':
            this.isCycloneDXEnabled = common.toBoolean(item.propertyValue);
            break;
          case 'bom.original.retention.enabled':
            this.isOriginalBomRetentionEnabled = common.toBoolean(
              item.propertyValue,
            );
            break;
          case 'bom.original.retention.policy':
            this.originalBomRetentionPolicy = item.propertyValue;
            break;
          case 'bom.original.expiration.days':
            this.originalBomExpirationDays = Number(item.propertyValue);
            break;
          case 'bom.validation.mode':
            this.bomValidationMode = item.propertyValue;
            break;
          case 'bom.validation.tags.exclusive':
            this.bomValidationTagsExclusive = JSON.parse(item.propertyValue);
            break;
          case 'bom.validation.tags.inclusive':
            this.bomValidationTagsInclusive = JSON.parse(item.propertyValue);
            break;
        }
      }
      this.savedOriginalBomRetention = { ...this.originalBomRetention };
    });
  },
};
</script>
