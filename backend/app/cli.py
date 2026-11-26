"""Comandos de administración.

Crear la primera cuenta de coordinador (la base de datos nace vacía):

    docker compose exec backend python -m app.cli crear-usuario \
        --nombre "Ana Coordinadora" --correo ana@ejemplo.com --rol coordinador
"""
import argparse
import getpass
import sys

from pydantic import ValidationError
from sqlalchemy import select

from app.database import SessionLocal
from app.models import Usuario
from app.schemas import UsuarioAdminIn
from app.security import hash_password


def crear_usuario(args: argparse.Namespace) -> int:
    password = args.password or getpass.getpass("Contraseña (mín. 8, letras y números): ")
    if not args.password and getpass.getpass("Repite la contraseña: ") != password:
        print("Las contraseñas no coinciden.", file=sys.stderr)
        return 1
    try:
        datos = UsuarioAdminIn(nombre=args.nombre, correo=args.correo, password=password, rol=args.rol)
    except ValidationError as exc:
        for e in exc.errors():
            print(f"- {e['loc'][0]}: {str(e['msg']).replace('Value error, ', '')}", file=sys.stderr)
        return 1
    with SessionLocal() as db:
        if db.scalar(select(Usuario).where(Usuario.correo == datos.correo)):
            print("Ese correo ya existe.", file=sys.stderr)
            return 1
        db.add(
            Usuario(
                nombre=datos.nombre,
                correo=datos.correo,
                password_hash=hash_password(datos.password),
                rol=datos.rol,
            )
        )
        db.commit()
    print(f"Listo: cuenta {datos.rol} creada para {datos.correo}.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(prog="app.cli")
    sub = parser.add_subparsers(dest="comando", required=True)
    p = sub.add_parser("crear-usuario", help="Crea una cuenta con el rol indicado")
    p.add_argument("--nombre", required=True)
    p.add_argument("--correo", required=True)
    p.add_argument("--rol", default="ciudadano", choices=["ciudadano", "moderador", "coordinador", "enlace"])
    p.add_argument("--password", help="Si se omite, se pide por teclado")
    p.set_defaults(func=crear_usuario)
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
