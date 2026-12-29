// Copyright 2013 Lovell Fuller and others.
// SPDX-License-Identifier: Apache-2.0

'use strict';

import speakingurl from 'speakingurl';
import hepburn from 'hepburn';
import { pinyin } from 'pinyin-pro';

function customCharsAsArray (custom) {
  custom = custom || [];
  return Array.isArray(custom) ? custom : Object.keys(custom);
}

export default function limax (text, opt) {
  const options = typeof opt === 'string'
    ? { separator: opt }
    : opt || {};

  const customChars = customCharsAsArray(options.custom);
  text = text.replace(
    /(\S)(['\u2018\u2019\u201A\u201B\u2032\u2035\u0301])(\S)/g, // eslint-disable-line no-misleading-character-class
    (match, left, apostrophe, right) => {
      if (customChars.includes(apostrophe)) return match;
      return left + (options.separateApostrophes === true ? ' ' : '') + right;
    }
  );

  // Break out any numbers contained within a word
  if (options.separateNumbers === true) {
    text = text.replace(/([^\d\s])([0-9]+)([^\d\s])/g, '$1 $2 $3');
  }

  // Should we remove the separator before a digit where previous word does not end in a digit?
  let mergeDigitSuffixes = false;

  // Language-specific behaviour
  const lang = options.lang || '';
  if (lang.toLowerCase().startsWith('ja') || hepburn.containsKana(text)) {
    // Convert from Japanese Kana using Hepburn romanisation
    text = hepburn.fromKana(text);
    // Remove any remaining non-Kana, e.g. Kanji
    text = text.replace(/([^A-Za-z0-9\- ]+)/g, '');
  } else if (pinyin && (lang.toLowerCase().startsWith('zh') || /[\u4e00-\u9fa5]+/.test(text))) {
    // Should we use tone numbers? (default is true)
    const tone = (typeof options.tone === 'boolean') ? options.tone : true;
    mergeDigitSuffixes = tone;
    const data = pinyin(text, { type: 'all', toneType: 'none', nonZh: 'consecutive' }).map(item => {
      if (item.isZh) {
        return tone ? `${item.pinyin}${item.num || ''}` : item.pinyin;
      } else {
        return item.origin;
      }
    });
    text = data.join(' ');
    // Remove punctuation symbols
    const customNonPunctuation = customChars.map(function (c) { return `\\${c}`; }).join('');
    const nonPunctuationMatcher = new RegExp(`([^0-9A-Za-z ${customNonPunctuation}]+)`, 'g');
    text = text.replace(nonPunctuationMatcher, '');
    // Remove space around single character words, caused by non-Mandarin symbols in otherwise Mandarin text
    text = text.replace(/([^1-4]) ([A-Za-z]) /g, '$1$2');
  }
  // Convert to slug using speakingurl
  const separator = options.replacement || options.separator;
  // Preserve combining diaeresis (U+0308) so speakingurl can map ä→ae, ö→oe, ü→ue
  // NFC recomposes the remaining combining marks back into precomposed characters
  const deburredText = text.normalize('NFKD').replace(/[\u0300-\u0307\u0309-\u036f]/g, '').normalize('NFC');
  const slug = speakingurl(deburredText, {
    lang: lang || 'en',
    separator: typeof separator === 'string' ? separator : '-',
    maintainCase: options.maintainCase || false,
    custom: options.custom || {}
  });
  // Remove separator before a digit where previous word does not end in a digit
  return mergeDigitSuffixes
    ? slug.replace(/([^0-9])-([0-9])/g, '$1$2')
    : slug;
}
