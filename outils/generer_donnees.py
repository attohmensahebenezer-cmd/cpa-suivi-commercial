# -*- coding: utf-8 -*-
"""Génère les données initiales de la plateforme à partir de l'export de la base Notion.

Usage : python generer_donnees.py <export_notion.json>
Produit : supabase/seed.sql (chargement dans Supabase) et data/demo.json (mode démo).
"""
import json
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)

ECOLES = {"Écoles & centres de formation", "Fablabs & incubateurs"}

PRODUITS = [
    # nom, éditeur, catégorie, unité
    ("AutoCAD", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("AutoCAD LT", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("Fusion (Fusion 360)", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("Revit", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("Civil 3D", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("Navisworks Manage", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("AEC Collection (Architecture, Engineering & Construction)", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("Product Design & Manufacturing Collection", "Autodesk", "Licence", "abonnement annuel / poste"),
    ("SOLIDWORKS Standard", "Dassault Systèmes", "Licence", "licence / poste"),
    ("SOLIDWORKS Professional", "Dassault Systèmes", "Licence", "licence / poste"),
    ("SOLIDWORKS Premium", "Dassault Systèmes", "Licence", "licence / poste"),
    ("Formation AutoCAD – initiation", "CPA", "Formation", "par participant"),
    ("Formation Fusion 360 – conception", "CPA", "Formation", "par participant"),
    ("Formation Fusion 360 – fabrication (FAO)", "CPA", "Formation", "par participant"),
    ("Formation Revit – BIM", "CPA", "Formation", "par participant"),
    ("Formation SOLIDWORKS", "CPA", "Formation", "par participant"),
    ("Accompagnement / déploiement sur site", "CPA", "Service", "par jour"),
]


def sql(v):
    if v is None or v == "":
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "array[" + ", ".join(sql(x) for x in v) + "]::text[]" if v else "'{}'::text[]"
    return "'" + str(v).replace("'", "''") + "'"


def convertir(r):
    try:
        logiciels = json.loads(r.get("Logiciels CPA") or "[]")
    except ValueError:
        logiciels = []
    return {
        "nom": r.get("Entreprise"),
        "categorie": "ecole" if r.get("Type") in ECOLES else "entreprise",
        "type": r.get("Type"),
        "zone": r.get("Zone"),
        "cible_cle": r.get("Cible clé") == "__YES__",
        "priorite": r.get("Priorité"),
        "secteur": r.get("Secteur"),
        "activite": r.get("Activité"),
        "besoins": r.get("Besoins logiciels"),
        "logiciels": logiciels,
        "telephone": r.get("Téléphone"),
        "email": r.get("E-mail"),
        "site_web": r.get("Site web"),
        "adresse": r.get("Adresse"),
        "interlocuteur": r.get("Interlocuteur"),
        "taille": r.get("Taille"),
        "fiabilite": r.get("Fiabilité contact"),
        "source": r.get("Source"),
        "commentaires": r.get("Commentaires"),
        "etape": "a_contacter",
    }


def main(src):
    rows = json.load(open(src, encoding="utf-8"))["results"]
    prospects = sorted((convertir(r) for r in rows), key=lambda p: (p["categorie"], p["type"] or "", p["nom"].lower()))

    cols = list(prospects[0].keys())
    lignes = ["-- Données initiales : prospects issus de la base Notion + catalogue (prix à renseigner).",
              "-- À exécuter une seule fois, après schema.sql.", ""]
    lignes.append(f"insert into public.prospects ({', '.join(cols)}) values")
    lignes.append(",\n".join("  (" + ", ".join(sql(p[c]) for c in cols) + ")" for p in prospects) + ";")
    lignes.append("")
    lignes.append("insert into public.produits (nom, editeur, categorie, unite) values")
    lignes.append(",\n".join("  (" + ", ".join(sql(x) for x in prod) + ")" for prod in PRODUITS) + ";")
    with open(os.path.join(RACINE, "supabase", "seed.sql"), "w", encoding="utf-8") as f:
        f.write("\n".join(lignes) + "\n")

    demo = {"prospects": prospects,
            "produits": [dict(zip(("nom", "editeur", "categorie", "unite"), p), prix_fcfa=None) for p in PRODUITS]}
    os.makedirs(os.path.join(RACINE, "data"), exist_ok=True)
    with open(os.path.join(RACINE, "data", "demo.json"), "w", encoding="utf-8") as f:
        json.dump(demo, f, ensure_ascii=False)
    print(len(prospects), "prospects ;", len(PRODUITS), "produits")


if __name__ == "__main__":
    main(sys.argv[1])
