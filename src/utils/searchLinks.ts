import type { ConnectionItem } from './parseConnections';

const searchUrl = (page: string, name: string) => `/${page}?q=${encodeURIComponent(name.replace(/\s*\[[^\]]*\]\s*$/, '').trim())}`;

/** Where clicking an item in a chart should take the user, by connection type. */
export function linkForConnection(connectionKey: string): ((item: ConnectionItem) => string | undefined) | undefined {
  switch (connectionKey) {
    case 'Funding Sources':
      return (item) => searchUrl('companies', item.name);
    case 'Chemicals':
      return (item) => searchUrl('chemicals', item.name);
    case 'Universities':
    case 'Affiliations':
      return (item) => searchUrl('universities', item.name);
    case 'Researchers':
    case 'Collaborators':
      return (item) => searchUrl('researchers', item.name);
    default:
      return undefined;
  }
}

export function nounForConnection(connectionKey: string): string {
  return connectionKey === 'Funding Sources' ? 'funders' : connectionKey.toLowerCase();
}
