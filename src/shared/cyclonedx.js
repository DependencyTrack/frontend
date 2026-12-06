// CycloneDX specification versions the API server can export, with the formats each supports.
const CYCLONEDX_VERSIONS = [
  { value: '1.0', formats: ['XML'] },
  { value: '1.1', formats: ['XML'] },
  { value: '1.2', formats: ['XML', 'JSON'] },
  { value: '1.3', formats: ['XML', 'JSON'] },
  { value: '1.4', formats: ['XML', 'JSON'] },
  { value: '1.5', formats: ['XML', 'JSON'] },
  { value: '1.6', formats: ['XML', 'JSON'] },
  { value: '1.7', formats: ['XML', 'JSON'] },
];

export function cyclonedxVersionsFor(format) {
  return CYCLONEDX_VERSIONS.filter((v) => v.formats.includes(format)).map(
    (v) => v.value,
  );
}
