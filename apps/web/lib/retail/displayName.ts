const SUFFIXES: Record<string, string> = {
  INC: 'Inc.',
  'INC.': 'Inc.',
  CORP: 'Corp.',
  'CORP.': 'Corp.',
  CO: 'Co.',
  'CO.': 'Co.',
  LTD: 'Ltd.',
  'LTD.': 'Ltd.',
  PLC: 'plc',
  LLC: 'LLC',
  LP: 'LP',
  'N.V.': 'N.V.',
  NV: 'N.V.',
  SA: 'S.A.',
  AG: 'AG',
  THE: 'The',
  AND: 'and',
  OF: 'of',
};

function titleWord(word: string): string {
  return word
    .split('-')
    .map((part) => (part ? part[0]! + part.slice(1).toLowerCase() : part))
    .join('-');
}

/**
 * SEC's conformed names are upper case with registry suffixes
 * ("COSTCO WHOLESALE CORP /NEW"). For display only: drops the "/XX" state or
 * "/NEW" marker and title-cases words of four or more letters. Short words
 * stay upper case because they are usually acronyms (IBM, AT&T). Names that
 * already have lower-case letters are returned as they are.
 */
export function displayCompanyName(raw: string): string {
  const name = raw
    .replace(/\s+\/[A-Z]{2,3}\/?\s*$/u, '')
    .replace(/\s+\/NEW\/?\s*$/iu, '')
    .trim();
  if (/[a-z]/.test(name)) return name;
  return name
    .split(/\s+/)
    .map((token) => {
      const [, word = token, trail = ''] = /^(.*?)([,;]?)$/u.exec(token) ?? [];
      const suffix = SUFFIXES[word];
      if (suffix) return suffix + trail;
      if (/^[A-Z][A-Z-]{3,}$/.test(word)) return titleWord(word) + trail;
      return token;
    })
    .join(' ');
}
