<template>
  <p v-if="loadFailed" role="alert">
    {{ $t('message.dependency_graph_load_failed') }}
  </p>
  <p v-else-if="!dependants" role="status">{{ $t('message.loading') }}</p>
  <template v-else>
    <b-form-checkbox v-model="onlyDirect" switch class="mb-3">
      {{ $t('message.only_direct_project_dependencies') }}
    </b-form-checkbox>
    <p v-if="!filtered.length" role="status" class="text-muted">
      {{ $t('message.no_dependants') }}
    </p>
    <div v-else class="table-responsive">
      <table class="table table-hover" :aria-label="$t('message.dependants')">
        <thead>
          <tr>
            <th scope="col">{{ $t('message.group') }}</th>
            <th scope="col">{{ $t('message.name') }}</th>
            <th scope="col">{{ $t('message.version') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="node in rows" :key="node.uuid">
            <td>{{ node.group }}</td>
            <td>
              <a :href="$router.resolve(nodeRoute(node)).href">{{
                node.name
              }}</a>
            </td>
            <td>{{ node.version }}</td>
          </tr>
        </tbody>
      </table>
      <b-pagination
        v-if="filtered.length > pageSize"
        v-model="page"
        :total-rows="filtered.length"
        :per-page="pageSize"
      />
    </div>
  </template>
</template>

<script setup>
import axios from 'axios';
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import api from '@/shared/api.json';
import { findDependants, nodeRoute } from './dependencyGraph';

const props = defineProps({
  projectUuid: String,
  componentUuid: String,
});

const dependants = shallowRef(null);
const loadFailed = ref(false);
const onlyDirect = ref(false);
const page = ref(1);
const pageSize = 25;

const filtered = computed(() =>
  onlyDirect.value
    ? dependants.value.filter((node) => node.direct)
    : dependants.value,
);
const rows = computed(() =>
  filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize),
);
watch(onlyDirect, () => {
  page.value = 1;
});

const controller = new AbortController();
onMounted(async () => {
  try {
    const { data } = await axios.get(
      `${api.BASE_URL}/api/v2/projects/${props.projectUuid}/dependency-graph`,
      { signal: controller.signal },
    );
    dependants.value = findDependants(data.nodes, props.componentUuid);
  } catch {
    if (!controller.signal.aborted) loadFailed.value = true;
  }
});
onUnmounted(() => controller.abort());
</script>
