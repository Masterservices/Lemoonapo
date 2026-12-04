#!/usr/bin/env bash
# Télécharge les ressources CC0 du projet MakeHuman (dépôt MPFB2) dans studio-video/blender/cache/.
# Licence : CC0 (domaine public) pour le maillage de base, les cibles, le squelette et les poids.
# Usage : bash studio-video/blender/telecharger_ressources.sh
set -euo pipefail

ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CACHE="$ICI/cache"
SOURCE="https://raw.githubusercontent.com/makehumancommunity/mpfb2/master/src/mpfb/data"
mkdir -p "$CACHE"

telecharger() {
  local chemin="$1" fichier="$CACHE/$(basename "$1")"
  if [ -s "$fichier" ]; then
    echo "déjà là : $(basename "$fichier")"
    return
  fi
  curl -fsSL --retry 3 -o "$fichier" "$SOURCE/$chemin"
  echo "téléchargé : $(basename "$fichier")"
}

telecharger 3dobjs/base.obj
telecharger rigs/standard/rig.game_engine.json
telecharger rigs/standard/weights.game_engine.json
for origine in caucasian african asian; do
  telecharger "targets/macrodetails/${origine}-female-young.target.gz"
done
