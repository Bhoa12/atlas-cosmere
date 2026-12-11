'use strict';

const REQUEST_KEYS = new Set([
  'requestId', 'policyVersion', 'messages', 'responseFormat', 'maxOutputTokens'
]);
const MESSAGE_ROLES = new Set(['system', 'user', 'assistant']);

function fail(code) {
  return { ok: false, error: code };
}

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Validate the provider-neutral payload before crossing a model boundary.
 * Only original summaries and approved metadata should be supplied as context;
 * this contract deliberately has no raw EPUB/passsage field.
 */
function validateModelRequest(input) {
  try {
    if (!isRecord(input)) return fail('request:not_record');
    if (Reflect.ownKeys(input).some((key) => typeof key !== 'string' || !REQUEST_KEYS.has(key))) {
      return fail('request:unknown_field');
    }
    if (typeof input.requestId !== 'string' || !input.requestId.trim()) return fail('request:invalid_id');
    if (typeof input.policyVersion !== 'string' || !input.policyVersion.trim()) return fail('request:invalid_policy');
    if (!Array.isArray(input.messages) || input.messages.length === 0) return fail('request:empty_messages');
    for (let i = 0; i < input.messages.length; i += 1) {
      if (!Object.hasOwn(input.messages, i)) return fail('request:sparse_messages');
      const message = input.messages[i];
      if (!isRecord(message) || Reflect.ownKeys(message).some((key) => !['role', 'content'].includes(key))) {
        return fail('request:invalid_message');
      }
      if (!MESSAGE_ROLES.has(message.role) || typeof message.content !== 'string' || !message.content.trim()) {
        return fail('request:invalid_message');
      }
    }
    if (!['text', 'json'].includes(input.responseFormat)) return fail('request:invalid_format');
    if (!Number.isInteger(input.maxOutputTokens) || input.maxOutputTokens < 1 || input.maxOutputTokens > 8192) {
      return fail('request:invalid_token_limit');
    }
    return { ok: true };
  } catch {
    return fail('request:inspection_failed');
  }
}

function normalizeModelResult(value) {
  try {
    if (!isRecord(value) || Reflect.ownKeys(value).some((key) =>
      !['text', 'finishReason', 'inputTokens', 'outputTokens', 'modelLabel'].includes(key))) {
      return fail('result:invalid_shape');
    }
    if (typeof value.text !== 'string' || !value.text.trim()) return fail('result:empty_text');
    if (!['stop', 'length', 'refusal', 'unknown'].includes(value.finishReason)) {
      return fail('result:invalid_finish_reason');
    }
    for (const key of ['inputTokens', 'outputTokens']) {
      if (value[key] !== undefined && (!Number.isInteger(value[key]) || value[key] < 0)) {
        return fail('result:invalid_usage');
      }
    }
    if (value.modelLabel !== undefined &&
        (typeof value.modelLabel !== 'string' || value.modelLabel.length > 120)) {
      return fail('result:invalid_model_label');
    }
    return {
      ok: true,
      value: Object.freeze({
        text: value.text,
        finishReason: value.finishReason,
        inputTokens: value.inputTokens ?? null,
        outputTokens: value.outputTokens ?? null,
        modelLabel: value.modelLabel ?? null
      })
    };
  } catch {
    return fail('result:inspection_failed');
  }
}

function createModelProviderPort(adapter) {
  if (!isRecord(adapter) || typeof adapter.generate !== 'function') {
    throw new TypeError('provider:generate_required');
  }
  return Object.freeze({
    async generate(request, options = {}) {
      const checked = validateModelRequest(request);
      if (!checked.ok) return checked;
      if (options.signal !== undefined &&
          (!options.signal || typeof options.signal.aborted !== 'boolean')) {
        return fail('provider:invalid_abort_signal');
      }
      try {
        const raw = await adapter.generate(request, options);
        return normalizeModelResult(raw);
      } catch {
        return fail('provider:generation_failed');
      }
    }
  });
}

module.exports = { validateModelRequest, normalizeModelResult, createModelProviderPort };
