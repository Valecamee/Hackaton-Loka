"""Prepara el relieve del mapa para que el tablero funcione sin internet.

1. Descarga los mosaicos de elevación Terrarium (AWS Open Data, Mapzen/Tilezen) que cubren
   Colombia, zoom 3 a 7, en public/relieve/{z}/{x}/{y}.png.
2. Escribe src/data/colombia_mascara.json: un rectángulo amplio con Colombia como hueco, para
   atenuar países vecinos y mar sin perder su relieve, y src/data/colombia_contorno.json.

Uso: python scripts/preparar_relieve.py   (desde app_tablero/)
"""
import json
import math
import os
import urllib.request

from shapely.geometry import shape, mapping, box
from shapely.ops import unary_union

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
# Colombia continental + San Andrés, con margen para la vista inclinada.
OESTE, SUR, ESTE, NORTE = -83.0, -6.0, -65.0, 14.5
ZOOMS = range(3, 8)


def mosaico(lon, lat, z):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def descargar():
    total = 0
    for z in ZOOMS:
        x0, y0 = mosaico(OESTE, NORTE, z)
        x1, y1 = mosaico(ESTE, SUR, z)
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                ruta = os.path.join(RAIZ, "public", "relieve", str(z), str(x), f"{y}.png")
                if os.path.exists(ruta):
                    continue
                os.makedirs(os.path.dirname(ruta), exist_ok=True)
                urllib.request.urlretrieve(URL.format(z=z, x=x, y=y), ruta)
                total += 1
    print("mosaicos nuevos:", total)


def mascara():
    deptos = json.load(open(os.path.join(RAIZ, "src", "data", "colombia_departamentos.json"), encoding="utf-8"))
    pais = unary_union([shape(f["geometry"]).buffer(0) for f in deptos["features"]])
    # Se suaviza un poco: quita astillas entre departamentos que no comparten borde exacto.
    pais = pais.buffer(0.01).buffer(-0.01).simplify(0.005)
    fuera = box(-100, -25, -50, 30).difference(pais)
    for nombre, geom in (("colombia_mascara", fuera), ("colombia_contorno", pais)):
        salida = os.path.join(RAIZ, "src", "data", f"{nombre}.json")
        fc = {"type": "FeatureCollection", "features": [{"type": "Feature", "properties": {}, "geometry": mapping(geom)}]}
        with open(salida, "w", encoding="utf-8") as f:
            json.dump(fc, f, separators=(",", ":"))
        print(nombre, os.path.getsize(salida) // 1024, "KB")


if __name__ == "__main__":
    descargar()
    mascara()
