"""Reduce el GeoJSON de departamentos: coordenadas a 3 decimales, propiedades {id, nombre}."""
import json, sys
origen, datos, salida = sys.argv[1:4]
g = json.load(open(origen, encoding='utf-8'))
nombres = {e['id']: e['nombre'] for e in json.load(open(datos, encoding='utf-8'))['entidades']}
nombres['11'] = 'Bogotá D.C.'

def anillo(r):
    out = []
    for x, y in r:
        p = [round(x, 3), round(y, 3)]
        if not out or out[-1] != p:
            out.append(p)
    return out

feats = []
for f in g['features']:
    geo = f['geometry']
    if geo['type'] == 'Polygon':
        coords = [anillo(r) for r in geo['coordinates']]
    else:
        coords = [[anillo(r) for r in pol] for pol in geo['coordinates']]
    i = f['properties']['DPTO']
    feats.append({'type': 'Feature', 'properties': {'id': i, 'nombre': nombres[i]},
                  'geometry': {'type': geo['type'], 'coordinates': coords}})
json.dump({'type': 'FeatureCollection', 'features': feats}, open(salida, 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
print(len(feats), 'departamentos')
