from app import create_app
from app.extensions import db
from app.models import Role

DEFAULT_ROLES = [
    {
        "name": "clinician",
        "description": "Primary screening clinician managing patient demographics and intake",
        "permissions": ["patient:create", "patient:read", "patient:update", "session:manage"],
    },
    {
        "name": "ophthalmologist",
        "description": "Specialist clinician with full patient record view and edit privileges",
        "permissions": ["patient:create", "patient:read", "patient:update", "session:manage"],
    },
    {
        "name": "admin",
        "description": "System administrator for role oversight and audit log review",
        "permissions": ["patient:create", "patient:read", "patient:update", "session:manage", "audit:read", "user:manage"],
    },
]


def init_database():
    app = create_app()
    with app.app_context():
        db.create_all()
        for role_def in DEFAULT_ROLES:
            if not Role.query.filter_by(name=role_def["name"]).first():
                db.session.add(Role(**role_def))
        db.session.commit()
        print("RetinaCare database tables and roles initialized.")


if __name__ == "__main__":
    init_database()
