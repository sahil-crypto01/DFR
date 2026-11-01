import os
import secrets
import logging
from datetime import datetime, timezone
from app.database.db import users, init_db_indexes
from app.core.security import hash_password, log_audit_event

logger = logging.getLogger("uvicorn.error")


def bootstrap_system():
    """
    Initialize database indexes and ensure a secure administrator exists.
    Never overwrites an existing administrator.
    """
    logger.info("[BOOTSTRAP] Initializing DFRF database collections and indexes...")
    init_db_indexes()

    try:
        # Check if an administrator already exists
        existing_admin = users.find_one({"role": {"$in": ["Admin", "admin", "Administrator"]}})
        if existing_admin:
            logger.info(f"[BOOTSTRAP] Existing Administrator found ('{existing_admin.get('username')}'). No provisioning required.")
            return

        # No administrator exists: provision initial administrator
        admin_username = os.getenv("INITIAL_ADMIN_USERNAME", "admin").strip()
        admin_email = os.getenv("INITIAL_ADMIN_EMAIL", "admin@dfrf.local").strip().lower()
        admin_password = os.getenv("INITIAL_ADMIN_PASSWORD", "").strip()

        generated = False
        if not admin_password:
            # Generate strong random initial password if none configured
            admin_password = secrets.token_urlsafe(14)
            generated = True

        hashed_pw = hash_password(admin_password)

        new_admin = {
            "username": admin_username,
            "full_name": "Chief Security Officer",
            "email": admin_email,
            "password": hashed_pw,
            "role": "Admin",
            "status": "Active",
            "created_at": datetime.now(timezone.utc),
            "last_login": None,
            "source": "initial_provisioning"
        }

        users.insert_one(new_admin)
        log_audit_event(
            action="INITIAL_ADMIN_PROVISIONED",
            performed_by="system",
            target=admin_username,
            details={"email": admin_email, "role": "Admin"}
        )

        logger.info("=================================================================")
        logger.info("[BOOTSTRAP] INITIAL ADMINISTRATOR PROVISIONED SUCCESSFULLY")
        logger.info(f" Username : {admin_username}")
        logger.info(f" Email    : {admin_email}")
        logger.info(f" Role     : Admin")
        if generated:
            logger.info(f" Password : {admin_password}")
            logger.info(" IMPORTANT: Store this initial password securely and change it in User Management.")
        else:
            logger.info(" Password : [Configured from INITIAL_ADMIN_PASSWORD]")
        logger.info("=================================================================")

    except Exception as e:
        logger.error(f"[BOOTSTRAP] Error during system bootstrapping: {e}")
