#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"

fail() {
    printf '%s\n' "$1" >&2
    exit 1
}

[[ $# == 2 && $1 == --branch ]] || fail 'Использование: ./update.sh --branch <ветка>'
branch=$2
[[ $branch != -* && $branch != HEAD ]] && git check-ref-format "refs/heads/$branch" ||
    fail 'Некорректная ветка'

git fetch --no-tags --no-recurse-submodules origin "refs/heads/$branch" >/dev/null 2>&1 ||
    fail 'Не удалось получить ветку из origin'
commit=$(git rev-parse --verify 'FETCH_HEAD^{commit}')

git diff --quiet HEAD -- && git diff --cached --quiet HEAD -- ||
    fail 'Есть локальные изменения или не удалось проверить рабочее дерево'
if git show-ref --verify --quiet "refs/heads/$branch"; then
    git merge-base --is-ancestor "refs/heads/$branch" "$commit" ||
        fail 'Нельзя обновить ветку без потери локальных коммитов'
    git switch --no-overwrite-ignore -- "$branch"
    git merge --ff-only --no-overwrite-ignore "$commit"
else
    git switch --no-overwrite-ignore -c "$branch" "$commit"
fi
[[ $(git symbolic-ref HEAD) == "refs/heads/$branch" && $(git rev-parse HEAD) == "$commit" ]] ||
    fail 'Не удалось установить обновлённую версию'

npm ci --ignore-scripts --no-audit --no-fund
stage=$(mktemp -d ./.memento-build.XXXXXXXX)
trap 'rm -rf -- "$stage"' EXIT
npm run build -- --outDir "$stage/dist"
for file in index.html manifest.webmanifest sw.js icons/icon-192.png icons/icon-512.png; do
    [[ -s "$stage/dist/$file" ]] || fail "В сборке отсутствует $file"
done
node --check "$stage/dist/sw.js"
if [[ -d dist ]]; then
    mv --exchange -T "$stage/dist" dist
else
    mv -T "$stage/dist" dist
fi
