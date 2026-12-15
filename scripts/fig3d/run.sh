#!/bin/bash
# bash run.sh <fig> [samples=128]: one command per figure. textures -> two Blender passes -> game layers
set -e; cd "$(dirname "$0")"; F=$1; N=${2:-128}; PY=../blender/venv/bin/python; D=figs/$F; mkdir -p $D/r
read W H < <($PY -c "import json;c=json.load(open('figs.json'))['$F'];print(c['W'],c['H'])")
$PY textures.py $F
for M in shade spec; do FIGB=$PWD/$D/build FIGW=$W FIGH=$H WEAVE=0.25 MODE=$M $PY render.py black $D/r/pass-$M.png 2 $N > $D/r/$M.log 2>&1; done
$PY layers.py $F $D/layers && echo "DONE $F"
