#!/bin/sh
# Sube el número de versión para que los teléfonos carguen los archivos nuevos
n=$(( $(sed -n 's/.*name="build" content="\([0-9]*\)".*/\1/p' index.html) + 1 ))
sed -i "s/name=\"build\" content=\"[0-9]*\"/name=\"build\" content=\"$n\"/; s/?v=[0-9]*\"/?v=$n\"/g" index.html
echo "versión $n"
