import assert from 'node:assert/strict';

const packageName = /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/;
const exact = /^\d+\.\d+\.\d+$/;

// Resolve an npm lockfile edge from the nearest nested copy out to the root.
// A scoped override may be hoisted or reached through several dependencies.
function resolveCopy(packages, parent, name) {
  let at = parent;
  while (at) {
    const candidate = at + '/node_modules/' + name;
    if (Object.hasOwn(packages, candidate)) return candidate;
    const slash = at.lastIndexOf('/node_modules/');
    at = slash < 0 ? '' : at.slice(0, slash);
  }
  const root = 'node_modules/' + name;
  return Object.hasOwn(packages, root) ? root : null;
}
function descendants(packages, root) {
  const pending = [root],
    reached = new Set();
  while (pending.length) {
    const path = pending.pop();
    const pkg = packages[path];
    const deps = { ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies };
    for (const name of Object.keys(deps)) {
      const child = resolveCopy(packages, path, name);
      if (!child || reached.has(child)) continue;
      reached.add(child);
      pending.push(child);
    }
  }
  return reached;
}
export function verifyLockedOverrides(overrides, packages) {
  const paths = Object.keys(packages);
  const copies = (name) =>
    paths.filter((path) => path === 'node_modules/' + name || path.endsWith('/node_modules/' + name));
  function pin(name, version, reachable) {
    assert.match(name, packageName);
    assert.match(version, exact);
    const selected = copies(name).filter((path) => !reachable || reachable.has(path));
    assert(selected.length > 0, 'Unused dependency override: ' + name);
    for (const path of selected)
      assert.equal(packages[path].version, version, 'Override differs from locked artifact: ' + path);
  }
  for (const [name, entry] of Object.entries(overrides)) {
    if (typeof entry === 'string') {
      pin(name, entry);
      continue;
    }
    assert.match(name, packageName);
    assert(entry && typeof entry === 'object' && !Array.isArray(entry) && Object.keys(entry).length > 0);
    const roots = copies(name);
    assert(roots.length > 0, 'Unused override scope: ' + name);
    for (const root of roots) {
      const dependencies = descendants(packages, root);
      for (const [child, version] of Object.entries(entry)) pin(child, version, dependencies);
    }
  }
}
