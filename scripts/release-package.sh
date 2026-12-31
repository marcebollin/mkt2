#!/usr/bin/env bash
set -euo pipefail

test "$GITHUB_REF" = 'refs/heads/main'
test "$GITHUB_REPOSITORY" = 'marcebollin/mkt2'
tip="$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq .object.sha)"
if [[ "$tip" != "$GITHUB_SHA" ]]; then
  echo "A newer main revision will handle the release."
  exit 0
fi
version=$(node -p 'require("./package.json").version')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
tag=v$version
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm test
npm run eval
archive=$(npm pack --pack-destination "$work" --json --ignore-scripts | jq -er '.[0].filename')
tar -xzf "$work/$archive" -C "$work"
test "$(node "$work/package/bin/mkt2.mjs" --version)" = "$version"
mv "$work/$archive" "$work/mkt2.tgz"
(cd "$work" && sha256sum mkt2.tgz > mkt2.tgz.sha256)

# Keep the public download independent from the two registries. Verify an
# earlier manual release before reusing it. Never overwrite an existing tag.
if gh release view "$tag" >/dev/null 2>&1; then
  mkdir "$work/released"
  gh release download "$tag" --pattern 'mkt2.tgz*' --dir "$work/released"
  (
    cd "$work/released"
    sha256sum -c mkt2.tgz.sha256
    tar -xzf mkt2.tgz
    diff -qr "$work/package" package
  )
  echo "Verified the existing $tag download."
else
  gh release create "$tag" "$work/mkt2.tgz" "$work/mkt2.tgz.sha256" --target "$GITHUB_SHA" --generate-notes --latest
fi

# A retry can find the same package on one registry. Compare actual contents,
# independent of npm's tar metadata, before letting the release proceed.
publish_if_missing() {
  local name=$1 registry=$2 dir=$3 meta downloaded
  if meta=$(npm view "$name@$version" version --json --prefer-online --registry "$registry" --loglevel=silent); then
    [[ $(jq -er . <<<"$meta") == "$version" ]]
    local check
    check=$(mktemp -d "$work/check.XXXXXX")
    downloaded=$(npm pack "$name@$version" --registry "$registry" --ignore-scripts --json --pack-destination "$check" | jq -er '.[0].filename')
    tar -xzf "$check/$downloaded" -C "$check"
    diff -qr "$dir" "$check/package" || { echo "Different package already owns $name@$version." >&2; exit 1; }
  else
    jq -e '.error.code == "E404"' <<<"$meta" >/dev/null
    npm publish "$dir" --ignore-scripts --access public --registry "$registry"
  fi
}
if [[ "${MKT2_NPM_PUBLISH:-false}" == "true" ]]; then
  publish_if_missing mkt2 https://registry.npmjs.org "$work/package"
else
  echo "npm distribution awaits owner setup. The public GitHub download is available."
fi

# Only the scoped copy uses GitHub's ephemeral job token.
cp -R "$work/package" "$work/scoped"
(cd "$work/scoped" && npm pkg set name=@marcebollin/mkt2 publishConfig.registry=https://npm.pkg.github.com)
printf '%s\n' '//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}' > "$work/scoped.npmrc"
export NODE_AUTH_TOKEN="$GH_TOKEN" NPM_CONFIG_USERCONFIG="$work/scoped.npmrc"
publish_if_missing @marcebollin/mkt2 https://npm.pkg.github.com "$work/scoped"
