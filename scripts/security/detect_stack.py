#!/usr/bin/env python3
"""
Framework-agnostic backend technology stack discovery script.
Scans a repository directory to detect language, web framework, ORM, database,
authentication mechanisms, API documentation, and third-party integrations.
"""

import argparse
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Set

IGNORE_DIRS = {
    ".git", "node_modules", "venv", ".venv", "__pycache__", "dist", "build",
    "target", ".gradle", "bin", "obj", "vendor", ".expo", "Vulnerability Test Results",
    "scripts", ".github"
}


def iter_files(root: Path) -> List[Path]:
    files: List[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS]
        for fname in filenames:
            files.append(Path(dirpath) / fname)
    return files


def read_text_safe(path: Path, max_bytes: int = 200_000) -> str:
    try:
        if path.stat().st_size > max_bytes:
            return ""
        return path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


def detect_stack(repo_root: Path) -> Dict[str, Any]:
    files = iter_files(repo_root)
    rel_paths = [str(f.relative_to(repo_root)).replace("\\", "/") for f in files]

    languages: Set[str] = set()
    frameworks: Set[str] = set()
    orms: Set[str] = set()
    databases: Set[str] = set()
    auth_mechanisms: Set[str] = set()
    api_docs: Set[str] = set()
    manifests: List[str] = []
    integrations: Set[str] = set()
    backend_roots: Set[str] = set()

    for f, rel in zip(files, rel_paths):
        name = f.name.lower()
        ext = f.suffix.lower()
        if ext == ".py":
            languages.add("Python")
        elif ext in {".js", ".ts", ".mjs", ".cjs"} and not rel.startswith("mobile/"):
            languages.add("JavaScript/TypeScript")
        elif ext == ".java":
            languages.add("Java")
        elif ext == ".go":
            languages.add("Go")
        elif ext == ".rb":
            languages.add("Ruby")
        elif ext == ".php":
            languages.add("PHP")
        elif ext == ".cs":
            languages.add("C#")

        if name in {
            "requirements.txt", "pyproject.toml", "pipfile", "poetry.lock",
            "package.json", "pom.xml", "build.gradle", "go.mod", "gemfile", "composer.json"
        }:
            manifests.append(rel)
            if "/" in rel:
                backend_roots.add(rel.split("/")[0])

        if ext not in {".py", ".js", ".ts", ".java", ".go", ".rb", ".php", ".cs", ".txt", ".json", ".toml", ".xml", ".ini", ".env", ".example", ".yml", ".yaml"}:
            continue
        if rel.startswith("mobile/node_modules") or rel.startswith("mobile/"):
            # Skip frontend mobile app unless no backend exists
            if name != "package.json":
                continue

        text = read_text_safe(f)
        low = text.lower()

        # Frameworks
        if "fastapi" in low:
            frameworks.add("FastAPI")
        if "django" in low:
            frameworks.add("Django")
        if "flask" in low:
            frameworks.add("Flask")
        if "@nestjs/" in low:
            frameworks.add("NestJS")
        if re.search(r'require\(["\']express["\']\)|from\s+["\']express["\']', low):
            frameworks.add("Express")
        if "spring-boot" in low or "@springbootapplication" in low:
            frameworks.add("Java Spring Boot")
        if "laravel" in low:
            frameworks.add("Laravel")
        if "gin-gonic" in low:
            frameworks.add("Go Gin")
        if "rails" in low and name == "gemfile":
            frameworks.add("Ruby on Rails")
        if "microsoft.aspnetcore" in low:
            frameworks.add("ASP.NET Core")

        # ORMs & Databases
        if "sqlalchemy" in low:
            orms.add("SQLAlchemy")
        if "alembic" in low:
            orms.add("Alembic (Migrations)")
        if "prisma" in low:
            orms.add("Prisma")
        if "typeorm" in low:
            orms.add("TypeORM")
        if "hibernate" in low or "spring-data-jpa" in low:
            orms.add("Hibernate/JPA")
        if "sqlite" in low or name.endswith(".db"):
            databases.add("SQLite")
        if "postgresql" in low or "psycopg" in low:
            databases.add("PostgreSQL")
        if "mysql" in low or "pymysql" in low:
            databases.add("MySQL")
        if "mongodb" in low or "mongoose" in low or "pymongo" in low:
            databases.add("MongoDB")

        # Auth mechanisms
        if "jwt" in low or "pyjwt" in low or "jsonwebtoken" in low or "python-jose" in low:
            auth_mechanisms.add("JWT (Bearer Token)")
        if "oauth2passwordbearer" in low or "oauth2" in low:
            auth_mechanisms.add("OAuth2 Password Bearer")
        if "passlib" in low or "bcrypt" in low or "argon2" in low:
            auth_mechanisms.add("Password Hashing (passlib/bcrypt/argon2)")

        # API Docs
        if "swagger" in low or "openapi" in low or 'docs_url="/docs"' in low or "redoc_url" in low:
            api_docs.add("OpenAPI / Swagger UI / ReDoc")
        if "graphql" in low:
            api_docs.add("GraphQL")

        # Integrations
        if "openai" in low:
            integrations.add("OpenAI API")
        if "api.fda.gov" in low or "openfda" in low:
            integrations.add("OpenFDA Drug API")
        if "clinicaltrials.gov" in low:
            integrations.add("ClinicalTrials.gov API v2")
        if "ncbi.nlm.nih.gov" in low or "pubmed" in low:
            integrations.add("NCBI PubMed E-utilities")
        if "rxnav.nlm.nih.gov" in low or "rxnorm" in low:
            integrations.add("NLM RxNorm API")

    # Also detect .db files directly
    for rel in rel_paths:
        if rel.endswith(".db") or rel.endswith(".sqlite") or rel.endswith(".sqlite3"):
            databases.add(f"SQLite ({rel})")

    return {
        "repository_root": str(repo_root),
        "detected_backend_roots": sorted(backend_roots) or ["."],
        "languages": sorted(languages),
        "frameworks": sorted(frameworks),
        "orms": sorted(orms),
        "databases": sorted(databases),
        "auth_mechanisms": sorted(auth_mechanisms),
        "api_documentation": sorted(api_docs),
        "package_manifests": sorted(manifests),
        "third_party_integrations": sorted(integrations),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Detect backend technology stack.")
    parser.add_argument("--root", default=".", help="Repository root path")
    parser.add_argument("--output", default="", help="Optional JSON output file path")
    args = parser.parse_args()

    result = detect_stack(Path(args.root).resolve())
    payload = json.dumps(result, indent=2)
    if args.output:
        out_path = Path(args.output)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(payload, encoding="utf-8")
    else:
        print(payload)


if __name__ == "__main__":
    main()
