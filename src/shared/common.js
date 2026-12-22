/**
 * This module contains reusable code fragments that are utilitarian or provide minor user interface
 * snippet building that is generally too simplistic for Vue components, thus a pure Javascript
 * approach was implemented.
 */

'use strict';

import xssFilters from 'xss-filters';
const $common = function () {};

/**
 * Formats and returns a specialized label for a vulnerability source (NVD, NSP, VulnDB, OSSIndex etc).
 */
$common.formatSourceLabel = function formatSourceLabel(source) {
  if (!source) {
    return null;
  }
  let sourceClass = 'label-source-' + source.toLowerCase();
  return `<span class="label label-source ${sourceClass}">${source}</span>`;
};

/**
 * Formats and returns a specialized label for notifications (fail, warn, info)
 */
$common.formatNotificationLabel = function formatNotificationLabel(
  violationState,
) {
  if (!violationState) {
    return null;
  }
  let violationStateClass =
    'label-notification-' + violationState.toLowerCase();
  return `<span class="label label-notification ${violationStateClass}">${violationState}</span>`;
};

/**
 * Formats and returns a specialized label for a project tag.
 */
$common.formatProjectTagLabel = function formatProjectTagLabel(router, tag) {
  if (!tag) {
    return '';
  }
  return `<a href="${
    router.resolve({ name: 'Projects', query: { tags_all: tag } }).href
  }" class="badge text-bg-tag text-lowercase me-1">${xssFilters.inHTMLData(
    tag,
  )}</a>`;
};

/**
 * Formats and returns a specialized label for a project team.
 */
$common.formatProjectTeamLabel = function formatProjectTeamLabel(team) {
  if (!team) {
    return '';
  }
  return `<span class="badge badge-team text-lowercase me-1">${xssFilters.inHTMLData(
    team,
  )}</span>`;
};

/**
 * Formats and returns a specialized label for a vulnerability tag.
 */
$common.formatVulnerabilityTagLabel = function formatVulnerabilityTagLabel(
  router,
  tag,
) {
  if (!tag) {
    return '';
  }
  return `<a href="${router.resolve({ name: 'Vulnerabilities', query: { tag: tag.name } }).href}" class="badge text-bg-tag text-lowercase me-1">${xssFilters.inHTMLData(tag.name)}</a>`;
};

/**
 * Changes the first letter to uppercase and the remaining letters to lowercase.
 *
 * @param {string} string the String to capitalize
 */
$common.capitalize = function capitalize(string) {
  if (string && string.length > 2) {
    return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
  }
  return string;
};

/**
 * Converts a slug-case string to title case.
 * e.g. "oss-index" → "Oss Index", "internal" → "Internal"
 *
 * @param {string} slug the slug-case string to convert
 */
$common.titleCase = function titleCase(slug) {
  if (!slug) {
    return slug;
  }
  return slug
    .split('-')
    .map((w) => $common.capitalize(w))
    .join(' ');
};

/**
 * Formats and returns a specialized label for the severity of a vulnerability.
 */
$common.formatSeverityLabel = function formatSeverityLabel(severity) {
  if (!severity) {
    return '';
  }
  let severityLabel = $common.capitalize(severity);
  let severityClass = 'severity-' + severity.toLowerCase() + '-bg';

  return `
     <div style="height:24px;margin:-4px;">
        <div class="${severityClass} text-center float-start" style="width:24px; height:24px;">
            <i class="fa fa-bug" style="font-size:12px; padding:6px" aria-hidden="true"></i>
         </div>
         <div class="text-center float-start" style="height:24px;">
             <div style="font-size:12px; padding:4px"><span class="severity-value">${severityLabel}</span></div>
         </div>
     </div>`;
};

/**
 * Formats and returns a specialized label for the state of policy violations.
 */
$common.formatViolationStateLabel = function formatViolationStateLabel(
  violationState,
) {
  if (!violationState) {
    return null;
  }
  let sourceClass = 'label-notification-' + violationState.toLowerCase();
  return `<span class="label label-notification ${sourceClass}">${violationState}</span>`;
};

/**
 * Formats a policy violation message as a single truncated line, with the full message as tooltip.
 */
$common.formatViolationMessage = function formatViolationMessage(message) {
  if (!message) {
    return '';
  }
  return `<div class="truncate-ellipsis"><span title="${xssFilters.inDoubleQuotedAttr(message)}">${xssFilters.inHTMLData(message)}</span></div>`;
};

$common.formatCweLabel = function formatCweLabel(cweId, cweName) {
  if (cweId && cweName) {
    return (
      "<div class='truncate-ellipsis'><span>CWE-" +
      cweId +
      ' ' +
      cweName +
      '</span></div>'
    );
  } else {
    return '';
  }
};

$common.formatCweShortLabel = function formatCweShortLabel(cweId, cweName) {
  if (cweId && cweName) {
    return (
      "<span data-bs-toggle='tooltip' data-bs-placement='bottom' title='" +
      cweName +
      "'>CWE-" +
      cweId +
      '</span>'
    );
  } else {
    return '';
  }
};

/**
 * Formats and returns a specialized label for a vulnerability analyzer.
 */
$common.formatAnalyzerLabel = function formatAnalyzerLabel(
  analyzer,
  vulnSource,
  vulnId,
  referenceUrl,
) {
  if (!analyzer) {
    return null;
  }
  let analyzerUrl = referenceUrl;
  if (!analyzerUrl) {
    switch (vulnSource) {
      case 'GITHUB':
        analyzerUrl = 'https://github.com/advisories/' + vulnId;
        break;
      case 'NVD':
        analyzerUrl = 'https://nvd.nist.gov/vuln/detail/' + vulnId;
        break;
      case 'OSV':
        analyzerUrl = 'https://osv.dev/vulnerability/' + vulnId;
        break;
    }
  }

  const escapedLabel = xssFilters.inHTMLData($common.titleCase(analyzer));
  let analyzerLabel;
  if (analyzerUrl) {
    const sanitizedUrl = xssFilters.uriInDoubleQuotedAttr(analyzerUrl);
    analyzerLabel = `<a href="${sanitizedUrl}" target="_blank">${escapedLabel} <i class="fa fa-external-link"></i></a>`;
  } else {
    analyzerLabel = `<span class="label-analyzer-internal"> ${escapedLabel} </span>`;
  }

  return `<span class="label label-source label-analyzer" style="white-space:nowrap;">${analyzerLabel}</span>`;
};

/**
 * Formats an external reference URL as an anchor tag, sanitizing the URI for a
 * double-quoted href attribute without double-encoding existing percent-encoded
 * sequences.
 */
$common.formatExternalReferenceLink = function formatExternalReferenceLink(
  value,
) {
  const rawUrl = $common.valueWithDefault(value, '');
  if (!rawUrl) {
    return '';
  }
  const sanitizedUrl = xssFilters
    .uriInDoubleQuotedAttr(rawUrl)
    .replace(/%25([0-9a-fA-F]{2})/g, '%$1');
  return `<a href="${sanitizedUrl}">${xssFilters.inHTMLData(rawUrl)}</a>`;
};

/**
 * Given the source of a vulnerability (vulnSource) and the vulnerabilities identifier, create
 * a value object which also contains the proper name of the source and the URL to the vulnerability
 * hosted by the source.
 * @param vulnSource the source of a vulnerability
 * @param vulnId the unique identifier
 * @returns a SourceInfo object
 */
$common.resolveSourceVulnInfo = function resolveSourceVulnInfo(
  vulnSource,
  vulnId,
) {
  let sourceInfo = {};
  sourceInfo.source = vulnSource;
  sourceInfo.vulnId = vulnId;
  switch (vulnSource) {
    case 'INTERNAL':
      // TODO
      break;
    case 'NVD':
      sourceInfo.name = 'National Vulnerability Database';
      sourceInfo.url = 'https://nvd.nist.gov/vuln/detail/' + vulnId;
      break;
    case 'GITHUB':
      sourceInfo.name = 'GitHub Advisories';
      sourceInfo.url = 'https://github.com/advisories/' + vulnId;
      break;
    case 'OSSINDEX':
      sourceInfo.name = 'OSS Index';
      sourceInfo.url = 'https://ossindex.sonatype.org/vuln/' + vulnId;
      break;
    case 'SNYK':
      sourceInfo.name = 'Snyk';
      sourceInfo.url = 'https://security.snyk.io/vuln/' + vulnId;
      break;
    case 'OSV':
      sourceInfo.name = 'Open Source Vulnerability Database';
      sourceInfo.url = 'https://osv.dev/vulnerability/' + vulnId;
      break;
    case 'GSD':
      sourceInfo.name = 'Global Security Database';
      sourceInfo.url = 'https://github.com/cloudsecurityalliance/gsd-database';
      break;
    case 'VULNDB':
      sourceInfo.name = 'VulnDB';
      sourceInfo.url =
        'https://vulndb.cyberriskanalytics.com/vulnerabilities/' + vulnId;
      break;
    case 'UNKNOWN':
      // Not possible to provide any additional information.
      break;
  }
  return sourceInfo;
};

$common.resolveVulnAliases = function resolveVulnAliases(vulnSource, aliases) {
  if (!vulnSource || !aliases) {
    return [];
  }

  let resolvedAliases = aliases.flatMap((alias) => {
    const _resolvedAliases = [];
    if (vulnSource !== 'INTERNAL' && alias.internalId) {
      _resolvedAliases.push(
        $common.resolveSourceVulnInfo('INTERNAL', alias.internalId),
      );
    }
    if (vulnSource !== 'NVD' && alias.cveId) {
      _resolvedAliases.push($common.resolveSourceVulnInfo('NVD', alias.cveId));
    }
    if (vulnSource !== 'GITHUB' && alias.ghsaId) {
      _resolvedAliases.push(
        $common.resolveSourceVulnInfo('GITHUB', alias.ghsaId),
      );
    }
    if (vulnSource !== 'OSSINDEX' && alias.sonatypeId) {
      _resolvedAliases.push(
        $common.resolveSourceVulnInfo('OSSINDEX', alias.sonatypeId),
      );
    }
    if (vulnSource !== 'SNYK' && alias.snykId) {
      _resolvedAliases.push(
        $common.resolveSourceVulnInfo('SNYK', alias.snykId),
      );
    }
    if (vulnSource !== 'OSV' && alias.osvId) {
      _resolvedAliases.push($common.resolveSourceVulnInfo('OSV', alias.osvId));
    }
    if (vulnSource !== 'GSD' && alias.gsdId) {
      _resolvedAliases.push($common.resolveSourceVulnInfo('GSD', alias.gsdId));
    }
    if (vulnSource !== 'VULNDB' && alias.vulnDbId) {
      _resolvedAliases.push(
        $common.resolveSourceVulnInfo('VULNDB', alias.vulnDbId),
      );
    }
    if (vulnSource !== 'CX' && alias.cxId) {
      _resolvedAliases.push($common.resolveSourceVulnInfo('CX', alias.cxId));
    }
    return _resolvedAliases;
  });

  // Deduplicate by vulnerability ID, so we're not showing the same ID more than once.
  resolvedAliases = [
    ...new Map(resolvedAliases.map((alias) => [alias.vulnId, alias])).values(),
  ];

  // Sort aliases by vulnerability ID to achieve consistent output.
  return resolvedAliases.sort((a, b) => {
    if (a.vulnId < b.vulnId) {
      return -1;
    }
    if (a.vulnId > b.vulnId) {
      return 1;
    }
    return 0;
  });
};

/**
 *
 * @param {*} i18n - VueI18n instance with $t translate function available
 * @returns a specialized label for an analysis state (NOT_SET, APPROVED, REJECTED, etc).
 * It must have a corresponding entry in the locales files (e.g. src/locales/en.json)
 * (not_set, approved, rejected, etc.)
 */
$common.makeAnalysisStateLabelFormatter = (i18n) => {
  return function (value) {
    switch (value) {
      case 'APPROVED':
      case 'REJECTED':
      case 'NOT_SET':
      case 'EXPLOITABLE':
      case 'IN_TRIAGE':
      case 'FALSE_POSITIVE':
      case 'NOT_AFFECTED':
      case 'RESOLVED':
        return i18n.$t(`message.${value.toLowerCase()}`);
      default:
        return null;
    }
  };
};

/**
 *
 * @param {*} i18n - VueI18n instance with $t translate function available
 * @returns a specialized label for an analysis justification (CODE_NOT_REACHABLE, etc).
 * It must have a corresponding entry in the locales files (e.g. src/locales/en.json)
 * (code_not_reachable, etc.)
 */
$common.makeAnalysisJustificationLabelFormatter = (i18n) => {
  return function (value) {
    switch (value) {
      case 'NOT_SET':
      case 'CODE_NOT_PRESENT':
      case 'CODE_NOT_REACHABLE':
      case 'REQUIRES_CONFIGURATION':
      case 'REQUIRES_DEPENDENCY':
      case 'REQUIRES_ENVIRONMENT':
      case 'PROTECTED_BY_COMPILER':
      case 'PROTECTED_AT_RUNTIME':
      case 'PROTECTED_AT_PERIMETER':
      case 'PROTECTED_BY_MITIGATING_CONTROL':
        return i18n.$t(`message.${value.toLowerCase()}`);
      default:
        return null;
    }
  };
};

/**
 *
 * @param {*} i18n - VueI18n instance with $t translate function available
 * @returns a specialized label for an analysis response (WILL_NOT_FIX, etc).
 * It must have a corresponding entry in the locales files (e.g. src/locales/en.json)
 * (will_not_fix, etc.)
 */
$common.makeAnalysisResponseLabelFormatter = (i18n) => {
  return function (value) {
    switch (value) {
      case 'NOT_SET':
      case 'CAN_NOT_FIX':
      case 'WILL_NOT_FIX':
      case 'UPDATE':
      case 'ROLLBACK':
      case 'WORKAROUND_AVAILABLE':
        return i18n.$t(`message.${value.toLowerCase()}`);
      default:
        return null;
    }
  };
};

/**
 *
 * @param {*} i18n - VueI18n instance with $t translate function available
 * @returns a specialized label for component and project classifiers (APPLICATION, LIBRARY, etc).
 * It must have a corresponding entry in the locales files (e.g. src/locales/en.json)
 * (application, library, etc.)
 */
$common.componentClassifierLabelFormatter = (i18n) => {
  return function (value) {
    switch (value) {
      case 'APPLICATION':
      case 'FRAMEWORK':
      case 'LIBRARY':
      case 'CONTAINER':
      case 'OPERATING_SYSTEM':
      case 'DEVICE':
      case 'FIRMWARE':
      case 'FILE':
        return i18n.$t(`message.component_${value.toLowerCase()}`);
      default:
        return null;
    }
  };
};

/**
 *
 * @param {*} i18n - VueI18n instance with $t translate function available
 * @returns a specialized label for component and project classifiers (APPLICATION, LIBRARY, etc).
 * It must have a corresponding entry in the locales files (e.g. src/locales/en.json)
 * (application, library, etc.)
 */
$common.componentClassifierLabelProjectUrlFormatter = (i18n) => {
  return function (value) {
    const url = this.routerFunc().resolve({
      name: 'Projects',
      query: { classifier: value },
    }).href;

    switch (value) {
      case 'APPLICATION':
      case 'FRAMEWORK':
      case 'LIBRARY':
      case 'CONTAINER':
      case 'OPERATING_SYSTEM':
      case 'DEVICE':
      case 'FIRMWARE':
      case 'FILE':
        return `<a href="${url}">${i18n.$t(
          `message.component_${value.toLowerCase()}`,
        )}</a>`;
      default:
        return null;
    }
  };
};

/**
 * Given a UNIX timestamp, this function will return a formatted date.
 * i.e. 15 Jan 2017
 */
$common.formatTimestamp = function formatTimestamp(timestamp, includeTime) {
  let date = new Date(timestamp);
  let months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  function pad(num) {
    return num < 10 ? '0' + num : num;
  }
  if (includeTime) {
    return (
      date.getDate() +
      ' ' +
      months[date.getMonth()] +
      ' ' +
      date.getFullYear() +
      ' at ' +
      pad(date.getHours()) +
      ':' +
      pad(date.getMinutes()) +
      ':' +
      pad(date.getSeconds())
    );
  } else {
    return (
      date.getDate() + ' ' + months[date.getMonth()] + ' ' + date.getFullYear()
    );
  }
};

/**
 * Formats a millisecond delta as a localized "just now" / "Xs ago" / "Xm ago" / "Xh ago" / "Xd ago" string.
 * Pass the i18n `$t` function bound to the calling component.
 */
$common.formatRelative = function formatRelative(diffMs, $t) {
  const diff = Math.max(0, Math.floor(diffMs / 1000));
  if (diff < 10) return $t('message.relative_just_now');
  if (diff < 60) return $t('message.relative_seconds_ago', { n: diff });
  const m = Math.floor(diff / 60);
  if (m < 60) return $t('message.relative_minutes_ago', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return $t('message.relative_hours_ago', { n: h });
  const d = Math.floor(h / 24);
  return $t('message.relative_days_ago', { n: d });
};

/*
 * Builds an audit pane title with one subtitle per component or project.
 */
$common.auditTitle = function auditTitle(title, ...subjects) {
  return {
    title,
    subtitles: subjects.map((subject) =>
      $common.concatenateComponentName(null, subject.name, subject.version),
    ),
  };
};

/*
 * Concatenates the group, name, and version of a component.
 */
$common.concatenateComponentName = function concatenateComponentName(
  group,
  name,
  version,
) {
  let g = $common.trimToNull(group);
  let n = $common.trimToNull(name);
  let v = $common.trimToNull(version);
  return (
    (g != null ? g + ' ' : '') +
    (n != null ? n : '') +
    (v != null ? ' ' + v : '')
  );
};

/**
 * Helper function that returns the variable if it is not null, undefined, NaN,
 * an empty string (""), 0, or false. Otherwise, returns the default value.
 */
$common.valueWithDefault = function valueWithDefault(variable, defaultValue) {
  if (variable) {
    return variable;
  } else {
    return defaultValue;
  }
};

/**
 * Given a total number of something and a lower number that is completed,
 * function will return a percentage rounded to the tenth decimal place.
 */
$common.calcProgressPercent = function calcProgressPercent(total, completed) {
  if (total == 0 || completed == 0) {
    // the absence of work does not imply progress.
    return 0;
  } else if (completed >= total) {
    // In something has already been completed (e.g. suppressed) and the completed value
    // is greater than the total, return 100%
    return 100;
  }

  let percentage = (completed / total) * 100;
  return Math.round(percentage * 10) / 10;
};

/**
 * Simulates a native thread sleep function for the specific number of milliseconds.
 */
$common.sleep = function sleep(milliseconds) {
  const date = Date.now();
  let currentDate;
  do {
    currentDate = Date.now();
  } while (currentDate - date < milliseconds);
};

/**
 * Converts a string representation of common boolean values and returns a boolean value.
 */
$common.toBoolean = function (string) {
  if (!string) {
    return false;
  }
  if (typeof string == 'boolean') {
    return string;
  }
  switch (string.toLowerCase().trim()) {
    case 'true':
    case 'yes':
    case '1':
      return true;
    case 'false':
    case 'no':
    case '0':
    case null:
      return false;
    default:
      return Boolean(string);
  }
};

$common.trimToNull = function (value) {
  if (typeof value === 'undefined') {
    return null;
  } else if (typeof value === 'string' && value.trim() === '') {
    return null;
  }
  return value;
};

$common.saveBlob = function (blob, filename) {
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking synchronously can cancel the download in some browsers.
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 0);
};

/*
 * GETs an attachment and saves it under the filename from the server's
 * Content-Disposition header, or fallbackFilename if the header has none.
 * Additional axios request options, e.g. validateStatus, can be passed via
 * options. Only successful responses are saved. The response is returned so
 * callers can handle other accepted statuses.
 */
$common.downloadAttachment = function (
  axios,
  url,
  params,
  fallbackFilename,
  options = {},
) {
  return axios
    .request({
      responseType: 'blob',
      url: url,
      method: 'get',
      params: params,
      ...options,
    })
    .then((response) => {
      if (response.status !== 200) {
        return response;
      }
      let filename = fallbackFilename;
      const disposition = response.headers['content-disposition'];
      if (disposition && disposition.indexOf('attachment') !== -1) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(
          disposition,
        );
        if (matches != null && matches[1]) {
          filename = matches[1].replace(/['"]/g, '');
        }
      }
      $common.saveBlob(new Blob([response.data]), filename);
      return response;
    });
};

$common.setQueryParams = function (url, params) {
  // During local development, the API base URL is empty,
  // leading to URLs such as "/api/v2/secrets".
  // URL parsing fails when the URL is not absolute,
  // so we supply a dummy localhost base URL if needed.
  const isRelative = url.startsWith('/');
  const parsed = isRelative ? new URL(url, 'http://localhost') : new URL(url);
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      parsed.searchParams.delete(key);
      for (const v of value) {
        if (v !== undefined && v !== null) {
          parsed.searchParams.append(key, v);
        }
      }
    } else if (value !== undefined && value !== null) {
      parsed.searchParams.set(key, value);
    }
  }
  return isRelative
    ? parsed.pathname + parsed.search + parsed.hash
    : parsed.href;
};

$common.sameQueryParams = function (a, b) {
  const canonicalize = (params) => {
    const pairs = [];
    for (const [key, value] of Object.entries(params || {})) {
      const values = Array.isArray(value) ? value : [value];
      for (const v of values) {
        if (v !== undefined && v !== null) {
          pairs.push([key, String(v)]);
        }
      }
    }
    return JSON.stringify(pairs.sort());
  };
  return canonicalize(a) === canonicalize(b);
};

$common.getCollectionLogicText = function (i18n, project) {
  // ProjectList passes v2 projects, Project.vue passes v1 projects.
  const tagName = project.collection_tag ?? project.collectionTag?.name;
  const tag = tagName ? xssFilters.inDoubleQuotedAttr(tagName) : '';
  switch (project.collection_logic ?? project.collectionLogic) {
    case 'AGGREGATE_DIRECT_CHILDREN':
      return i18n.$t(
        'message.collection_logic_metrics_by_aggregate_direct_children',
      );
    case 'AGGREGATE_DIRECT_CHILDREN_WITH_TAG':
      return i18n.$t(
        'message.collection_logic_metrics_by_aggregate_direct_children_with_tags',
        { tag },
      );
    case 'AGGREGATE_LATEST_VERSION_CHILDREN':
      return i18n.$t(
        'message.collection_logic_metrics_by_aggregate_latest_version',
      );
    default:
      return '';
  }
};

$common.OWASP_RR_LIKELIHOOD_TO_IMPACT_SEVERITY_MATRIX = {
  LOW: {
    LOW: 'INFO',
    MEDIUM: 'LOW',
    HIGH: 'MEDIUM',
  },
  MEDIUM: {
    LOW: 'LOW',
    MEDIUM: 'MEDIUM',
    HIGH: 'HIGH',
  },
  HIGH: {
    LOW: 'MEDIUM',
    MEDIUM: 'HIGH',
    HIGH: 'CRITICAL',
  },
  UNASSIGNED: {
    LOW: 'UNASSIGNED',
    MEDIUM: 'UNASSIGNED',
    HIGH: 'UNASSIGNED',
  },
};

export default {
  formatSourceLabel: $common.formatSourceLabel,
  formatNotificationLabel: $common.formatNotificationLabel,
  formatProjectTagLabel: $common.formatProjectTagLabel,
  formatProjectTeamLabel: $common.formatProjectTeamLabel,
  formatVulnerabilityTagLabel: $common.formatVulnerabilityTagLabel,
  capitalize: $common.capitalize,
  titleCase: $common.titleCase,
  formatSeverityLabel: $common.formatSeverityLabel,
  formatViolationStateLabel: $common.formatViolationStateLabel,
  formatViolationMessage: $common.formatViolationMessage,
  formatCweLabel: $common.formatCweLabel,
  formatCweShortLabel: $common.formatCweShortLabel,
  formatAnalyzerLabel: $common.formatAnalyzerLabel,
  formatExternalReferenceLink: $common.formatExternalReferenceLink,
  resolveSourceVulnInfo: $common.resolveSourceVulnInfo,
  resolveVulnAliases: $common.resolveVulnAliases,
  makeAnalysisStateLabelFormatter: $common.makeAnalysisStateLabelFormatter,
  makeAnalysisJustificationLabelFormatter:
    $common.makeAnalysisJustificationLabelFormatter,
  componentClassifierLabelFormatter: $common.componentClassifierLabelFormatter,
  componentClassifierLabelProjectUrlFormatter:
    $common.componentClassifierLabelProjectUrlFormatter,
  formatTimestamp: $common.formatTimestamp,
  formatRelative: $common.formatRelative,
  concatenateComponentName: $common.concatenateComponentName,
  auditTitle: $common.auditTitle,
  valueWithDefault: $common.valueWithDefault,
  calcProgressPercent: $common.calcProgressPercent,
  sleep: $common.sleep,
  toBoolean: $common.toBoolean,
  trimToNull: $common.trimToNull,
  saveBlob: $common.saveBlob,
  downloadAttachment: $common.downloadAttachment,
  setQueryParams: $common.setQueryParams,
  sameQueryParams: $common.sameQueryParams,
  OWASP_RR_LIKELIHOOD_TO_IMPACT_SEVERITY_MATRIX:
    $common.OWASP_RR_LIKELIHOOD_TO_IMPACT_SEVERITY_MATRIX,
  getCollectionLogicText: $common.getCollectionLogicText,
};
