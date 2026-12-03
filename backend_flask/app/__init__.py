from flask import Flask, jsonify
from flask_cors import CORS
from app.config import Config
from app.extensions import bcrypt, db, jwt
from app.middleware.auth_middleware import is_token_revoked
from app.routes.auth_routes import auth_bp
from app.routes.patient_routes import patient_bp
from app.routes.session_routes import session_bp


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    db.init_app(app)
    bcrypt.init_app(app)
    jwt.init_app(app)

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload):
        return is_token_revoked(jwt_payload)

    @jwt.revoked_token_loader
    def revoked_token_response(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session token has been revoked.", "code": "SESSION_REVOKED"}), 401

    @jwt.expired_token_loader
    def expired_token_response(_jwt_header, _jwt_payload):
        return jsonify({"error": "Token has expired.", "code": "SESSION_EXPIRED"}), 401

    app.register_blueprint(auth_bp)
    app.register_blueprint(patient_bp)
    app.register_blueprint(session_bp)

    @app.get("/api/v1/health")
    def health():
        return jsonify({"status": "ok", "service": "retinacare-api"}), 200

    return app
