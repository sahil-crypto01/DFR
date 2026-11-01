"""
DFRF System Comprehensive Test Suite
Validates all monitoring events, agent ingestion, authentication, RBAC,
session revocation, and evidence integrity end-to-end.
"""
import sys
import os
import uuid
import tempfile
from pathlib import Path
from datetime import datetime, timezone

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from fastapi.testclient import TestClient
from app.api.main import app
from app.database.db import (
    users,
    file_events,
    process_events,
    system_events,
    network_events,
    usb_events,
    log_events,
    evidence_hashes,
    token_blacklist,
    agent_heartbeats,
)
from app.core.security import hash_password

client = TestClient(app)

AGENT_TOKEN = os.getenv("MONITOR_AGENT_TOKEN", "m_nRuFLCfYqOQffN9ZcqdN9GGJ9B4K87KZ10x463pKQ")
AGENT_HEADERS = {"X-Agent-Token": AGENT_TOKEN}

test_results = []

def record_test(name, expected, actual, passed, details=""):
    test_results.append({
        "test": name,
        "expected": expected,
        "actual": actual,
        "passed": passed,
        "details": details
    })
    status_str = "PASS" if passed else "FAIL"
    print(f"[{status_str}] {name} => {actual}")


def run_tests():
    print("=================================================================")
    print("        DFRF SYSTEM VERIFICATION & COMPREHENSIVE TEST SUITE       ")
    print("=================================================================")

    # -------------------------------------------------------------
    # 1. AUTHENTICATION & ACCESS CONTROL TESTS
    # -------------------------------------------------------------
    print("\n--- 1. AUTHENTICATION & ACCESS CONTROL ---")
    
    # 1.1 Public Registration
    unique_suffix = uuid.uuid4().hex[:6]
    test_uname = f"analyst_{unique_suffix}"
    test_email = f"analyst_{unique_suffix}@dfrf-test.org"
    test_pwd = "Password@12345"

    reg_payload = {
        "full_name": "Test Security Analyst",
        "username": test_uname,
        "email": test_email,
        "password": test_pwd,
        "confirm_password": test_pwd
    }
    res = client.post("/register", json=reg_payload)
    passed = res.status_code == 200 and res.json().get("role") == "User"
    record_test("Public Registration Role is strictly 'User'", "HTTP 200 & role == 'User'", f"HTTP {res.status_code}, role={res.json().get('role')}", passed)

    # 1.2 Duplicate Username Rejection
    res_dup = client.post("/register", json=reg_payload)
    passed = res_dup.status_code == 400
    record_test("Reject Duplicate Username", "HTTP 400", f"HTTP {res_dup.status_code}", passed)

    # 1.3 Password Mismatch Rejection
    bad_match = reg_payload.copy()
    bad_match["username"] = f"mismatch_{unique_suffix}"
    bad_match["email"] = f"mismatch_{unique_suffix}@dfrf.org"
    bad_match["confirm_password"] = "DifferentPass@1"
    res_mismatch = client.post("/register", json=bad_match)
    passed = res_mismatch.status_code == 400
    record_test("Reject Password Confirmation Mismatch", "HTTP 400", f"HTTP {res_mismatch.status_code}", passed)

    # 1.4 Weak Password Rejection
    weak_pwd = reg_payload.copy()
    weak_pwd["username"] = f"weak_{unique_suffix}"
    weak_pwd["email"] = f"weak_{unique_suffix}@dfrf.org"
    weak_pwd["password"] = "passwordonly"
    weak_pwd["confirm_password"] = "passwordonly"
    res_weak = client.post("/register", json=weak_pwd)
    passed = res_weak.status_code == 400
    record_test("Reject Weak Password (Missing Numbers/Complexity)", "HTTP 400", f"HTTP {res_weak.status_code}", passed)

    # 1.5 Successful Login with Username
    login_res = client.post("/login", json={"username": test_uname, "password": test_pwd})
    passed = login_res.status_code == 200 and "access_token" in login_res.json()
    user_token = login_res.json().get("access_token")
    user_headers = {"Authorization": f"Bearer {user_token}"}
    record_test("Login with Username", "HTTP 200 with JWT", f"HTTP {login_res.status_code}", passed)

    # 1.6 Successful Login with Email
    login_email_res = client.post("/login", json={"username": test_email, "password": test_pwd})
    passed = login_email_res.status_code == 200 and "access_token" in login_email_res.json()
    record_test("Login with Registered Email Address", "HTTP 200 with JWT", f"HTTP {login_email_res.status_code}", passed)

    # 1.7 Invalid Password Rejection
    bad_login = client.post("/login", json={"username": test_uname, "password": "WrongPassword@99"})
    passed = bad_login.status_code == 401
    record_test("Reject Invalid Password", "HTTP 401", f"HTTP {bad_login.status_code}", passed)

    # 1.8 Profile Endpoint (/me)
    me_res = client.get("/me", headers=user_headers)
    passed = me_res.status_code == 200 and me_res.json().get("username") == test_uname
    record_test("Authenticated Profile Retrieval (/me)", f"username == '{test_uname}'", f"{me_res.json().get('username')}", passed)

    # 1.9 Normal User Forbidden from Admin Route (/users)
    users_forbidden = client.get("/users", headers=user_headers)
    passed = users_forbidden.status_code == 403
    record_test("RBAC: Normal User Forbidden from /users", "HTTP 403 Forbidden", f"HTTP {users_forbidden.status_code}", passed)

    # 1.10 Ensure an Admin user exists for testing admin functions
    admin_uname = f"admin_{unique_suffix}"
    admin_email = f"admin_{unique_suffix}@dfrf-sec.org"
    admin_pwd = "AdminPassword@123"
    users.insert_one({
        "username": admin_uname,
        "full_name": "SOC Lead Administrator",
        "email": admin_email,
        "password": hash_password(admin_pwd),
        "role": "Admin",
        "status": "Active",
        "created_at": datetime.now(timezone.utc)
    })
    admin_login = client.post("/login", json={"username": admin_uname, "password": admin_pwd})
    admin_token = admin_login.json().get("access_token")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 1.11 Administrator Allowed on /users
    admin_users_res = client.get("/users", headers=admin_headers)
    passed = admin_users_res.status_code == 200 and isinstance(admin_users_res.json(), list)
    record_test("RBAC: Administrator Access to /users", "HTTP 200 with User List", f"HTTP {admin_users_res.status_code}, count={len(admin_users_res.json())}", passed)

    # 1.12 Administrator User Provisioning via POST /users
    new_op_uname = f"op_{unique_suffix}"
    new_op_email = f"op_{unique_suffix}@agency.gov"
    create_op_res = client.post("/users", headers=admin_headers, json={
        "full_name": "Tier 2 Investigator",
        "username": new_op_uname,
        "email": new_op_email,
        "password": "OperatorPass@123",
        "role": "Investigator",
        "status": "Active"
    })
    passed = create_op_res.status_code == 200
    new_op_id = create_op_res.json().get("user_id")
    record_test("Admin User Provisioning (POST /users)", "HTTP 200 User Created", f"HTTP {create_op_res.status_code}", passed)

    # 1.13 Administrator User Status Toggle via PUT /users/{id}
    if new_op_id:
        update_op_res = client.put(f"/users/{new_op_id}", headers=admin_headers, json={"status": "Suspended"})
        passed = update_op_res.status_code == 200
        record_test("Admin Update User Status (PUT /users/{id})", "HTTP 200 Status Updated", f"HTTP {update_op_res.status_code}", passed)

        # 1.14 Suspended Account Cannot Log In
        suspended_login = client.post("/login", json={"username": new_op_uname, "password": "OperatorPass@123"})
        passed = suspended_login.status_code == 403
        record_test("Suspended Account Login Rejection", "HTTP 403 Account Suspended", f"HTTP {suspended_login.status_code}", passed)

    # 1.15 Admin Cannot Delete Self
    self_del = client.delete(f"/users/{admin_login.json().get('user', {}).get('id')}", headers=admin_headers)
    passed = self_del.status_code == 400
    record_test("Admin Prevented From Deleting Self", "HTTP 400 Rejection", f"HTTP {self_del.status_code}", passed)

    # 1.16 Logout and Session Revocation
    logout_res = client.post("/logout", headers=user_headers)
    passed = logout_res.status_code == 200
    record_test("Logout Execution (POST /logout)", "HTTP 200 Session Revoked", f"HTTP {logout_res.status_code}", passed)

    # 1.17 Revoked Token Rejected on Protected Route
    revoked_check = client.get("/me", headers=user_headers)
    passed = revoked_check.status_code == 401
    record_test("Revoked Token Rejected on Protected Route", "HTTP 401 Session Terminated", f"HTTP {revoked_check.status_code}", passed)


    # -------------------------------------------------------------
    # 2. FILE MONITORING & WATCHDOG TESTS
    # -------------------------------------------------------------
    print("\n--- 2. FILE MONITORING & WATCHDOG ---")
    test_filepath = "C:\\forensic_test\\incident_evidence.txt"

    # 2.1 File Creation Event
    file_create_res = client.post("/agent/file-event", headers=AGENT_HEADERS, json={
        "event_type": "CREATED",
        "file_path": test_filepath,
        "sha256": "a" * 64,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": "win-agent-01"
    })
    passed = file_create_res.status_code == 200 and file_create_res.json().get("status") == "accepted"
    record_test("File Event Ingestion: CREATED", "HTTP 200 accepted", f"HTTP {file_create_res.status_code}", passed)

    # 2.2 File Modification Event
    file_mod_res = client.post("/agent/file-event", headers=AGENT_HEADERS, json={
        "event_type": "MODIFIED",
        "file_path": test_filepath,
        "sha256": "b" * 64,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": "win-agent-01"
    })
    passed = file_mod_res.status_code == 200
    record_test("File Event Ingestion: MODIFIED", "HTTP 200 accepted", f"HTTP {file_mod_res.status_code}", passed)

    # 2.3 File Move/Rename Event
    dest_filepath = "C:\\forensic_test\\renamed_evidence.txt"
    file_move_res = client.post("/agent/file-event", headers=AGENT_HEADERS, json={
        "event_type": "MOVED",
        "file_path": dest_filepath,
        "source_path": test_filepath,
        "destination_path": dest_filepath,
        "sha256": "b" * 64,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": "win-agent-01"
    })
    passed = file_move_res.status_code == 200
    record_test("File Event Ingestion: MOVED", "HTTP 200 accepted", f"HTTP {file_move_res.status_code}", passed)

    # 2.4 File Deletion Event
    file_del_res = client.post("/agent/file-event", headers=AGENT_HEADERS, json={
        "event_type": "DELETED",
        "file_path": dest_filepath,
        "sha256": None,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": "win-agent-01"
    })
    passed = file_del_res.status_code == 200
    record_test("File Event Ingestion: DELETED", "HTTP 200 accepted", f"HTTP {file_del_res.status_code}", passed)

    # 2.5 Verification via GET /file-events
    fe_get = client.get("/file-events")
    passed = fe_get.status_code == 200 and len(fe_get.json()) > 0
    record_test("Retrieval via GET /file-events", "HTTP 200 with Events", f"HTTP {fe_get.status_code}, count={len(fe_get.json())}", passed)


    # -------------------------------------------------------------
    # 3. PROCESS MONITORING TESTS
    # -------------------------------------------------------------
    print("\n--- 3. PROCESS MONITORING ---")
    proc_payload = {
        "processes": [
            {
                "pid": 1044,
                "name": "powershell.exe",
                "username": "NT AUTHORITY\\SYSTEM",
                "path": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
                "status": "RUNNING",
                "cpu_usage": 14.5,
                "memory_mb": 128.4,
                "risk": "High",
                "timestamp": datetime.now(timezone.utc).isoformat()
            },
            {
                "pid": 2048,
                "name": "explorer.exe",
                "username": "Administrator",
                "path": "C:\\Windows\\explorer.exe",
                "status": "RUNNING",
                "cpu_usage": 2.1,
                "memory_mb": 84.2,
                "risk": "Low",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        ],
        "hostname": "win-agent-01"
    }
    proc_res = client.post("/agent/process-events", headers=AGENT_HEADERS, json=proc_payload)
    passed = proc_res.status_code == 200 and proc_res.json().get("count") == 2
    record_test("Process Batch Ingestion (POST /agent/process-events)", "HTTP 200 count==2", f"HTTP {proc_res.status_code}, count={proc_res.json().get('count')}", passed)

    proc_get = client.get("/process-events")
    passed = proc_get.status_code == 200 and any(p.get("name") == "powershell.exe" for p in proc_get.json())
    record_test("Process Event Retrieval (GET /process-events)", "HTTP 200 containing powershell.exe", f"HTTP {proc_get.status_code}", passed)


    # -------------------------------------------------------------
    # 4. SYSTEM MONITORING TESTS
    # -------------------------------------------------------------
    print("\n--- 4. SYSTEM MONITORING ---")
    sys_payload = {
        "hostname": "win-soc-agent",
        "username": "Administrator",
        "operating_system": "Windows",
        "os_version": "10.0.19045",
        "kernel": "10.0.19045",
        "processor": "Intel64 Family 6 Model 158",
        "cpu_usage": 42.0,
        "cpu_cores": 8,
        "ram_usage": 64.5,
        "total_ram_gb": 16.0,
        "used_ram_gb": 10.3,
        "free_ram_gb": 5.7,
        "disk_usage": 55.0,
        "total_disk_gb": 512.0,
        "used_disk_gb": 281.6,
        "free_disk_gb": 230.4,
        "uptime": "2 days, 4:12:08",
        "ip_address": "192.168.1.105",
        "mac_address": "00:1A:2B:3C:4D:5E",
        "risk": "Low",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    sys_res = client.post("/agent/system-event", headers=AGENT_HEADERS, json=sys_payload)
    passed = sys_res.status_code == 200 and sys_res.json().get("status") == "accepted"
    record_test("System Telemetry Ingestion (POST /agent/system-event)", "HTTP 200 accepted", f"HTTP {sys_res.status_code}", passed)

    sys_get = client.get("/system-events")
    passed = sys_get.status_code == 200 and any(s.get("hostname") == "win-soc-agent" for s in sys_get.json())
    record_test("System Telemetry Retrieval (GET /system-events)", "HTTP 200 containing win-soc-agent", f"HTTP {sys_get.status_code}", passed)


    # -------------------------------------------------------------
    # 5. NETWORK MONITORING TESTS
    # -------------------------------------------------------------
    print("\n--- 5. NETWORK MONITORING ---")
    net_payload = {
        "connections": [
            {
                "pid": 3020,
                "process": "chrome.exe",
                "local_ip": "192.168.1.105",
                "local_port": 54321,
                "remote_ip": "142.250.190.46",
                "remote_port": 443,
                "status": "ESTABLISHED",
                "protocol": "TCP",
                "risk": "Low",
                "timestamp": datetime.now(timezone.utc).isoformat()
            },
            {
                "pid": 4010,
                "process": "nc.exe",
                "local_ip": "192.168.1.105",
                "local_port": 49152,
                "remote_ip": "198.51.100.23",
                "remote_port": 4444,
                "status": "ESTABLISHED",
                "protocol": "TCP",
                "risk": "High",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        ],
        "hostname": "win-agent-01"
    }
    net_res = client.post("/agent/network-events", headers=AGENT_HEADERS, json=net_payload)
    passed = net_res.status_code == 200 and net_res.json().get("count") == 2
    record_test("Network Sockets Ingestion (POST /agent/network-events)", "HTTP 200 count==2", f"HTTP {net_res.status_code}, count={net_res.json().get('count')}", passed)

    net_get = client.get("/network-events")
    passed = net_get.status_code == 200 and any(n.get("process") == "nc.exe" for n in net_get.json())
    record_test("Network Sockets Retrieval (GET /network-events)", "HTTP 200 containing nc.exe", f"HTTP {net_get.status_code}", passed)


    # -------------------------------------------------------------
    # 6. USB REMOVABLE MEDIA TESTS
    # -------------------------------------------------------------
    print("\n--- 6. USB REMOVABLE MEDIA ---")
    usb_conn_res = client.post("/agent/usb-event", headers=AGENT_HEADERS, json={
        "event": "CONNECTED",
        "device": "SanDisk Ultra USB 3.0",
        "mount_point": "E:\\",
        "filesystem": "FAT32",
        "total_gb": 32.0,
        "used_gb": 4.5,
        "free_gb": 27.5,
        "risk": "Medium",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": "win-agent-01"
    })
    passed = usb_conn_res.status_code == 200 and usb_conn_res.json().get("event") == "CONNECTED"
    record_test("USB Event Ingestion: CONNECTED", "HTTP 200 CONNECTED", f"HTTP {usb_conn_res.status_code}", passed)

    usb_rem_res = client.post("/agent/usb-event", headers=AGENT_HEADERS, json={
        "event": "REMOVED",
        "device": "SanDisk Ultra USB 3.0",
        "mount_point": "E:\\",
        "filesystem": "FAT32",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": "win-agent-01"
    })
    passed = usb_rem_res.status_code == 200 and usb_rem_res.json().get("event") == "REMOVED"
    record_test("USB Event Ingestion: REMOVED", "HTTP 200 REMOVED", f"HTTP {usb_rem_res.status_code}", passed)

    usb_get = client.get("/usb-events")
    passed = usb_get.status_code == 200 and any("SanDisk" in u.get("device", "") for u in usb_get.json())
    record_test("USB Events Retrieval (GET /usb-events)", "HTTP 200 containing SanDisk", f"HTTP {usb_get.status_code}", passed)


    # -------------------------------------------------------------
    # 7. LOG MONITORING TESTS
    # -------------------------------------------------------------
    print("\n--- 7. SYSTEM AUDIT & LOG MONITORING ---")
    log_payload = {
        "logs": [
            {
                "log": "Security Event 4625: An account failed to log on (Account: Guest)",
                "message": "Security Event 4625: An account failed to log on (Account: Guest)",
                "source": "SecurityAudit",
                "level": "ERROR",
                "timestamp": datetime.now(timezone.utc).isoformat()
            },
            {
                "log": "System Event 7036: Service Antivirus Core Service entered RUNNING state",
                "message": "System Event 7036: Service Antivirus Core Service entered RUNNING state",
                "source": "ServiceControlManager",
                "level": "INFO",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        ],
        "hostname": "win-agent-01"
    }
    log_res = client.post("/agent/log-events", headers=AGENT_HEADERS, json=log_payload)
    passed = log_res.status_code == 200 and log_res.json().get("count") == 2
    record_test("Log Batch Ingestion (POST /agent/log-events)", "HTTP 200 count==2", f"HTTP {log_res.status_code}, count={log_res.json().get('count')}", passed)

    log_get = client.get("/log-events")
    passed = log_get.status_code == 200 and any("4625" in str(l.get("message", "")) for l in log_get.json())
    record_test("Log Events Retrieval (GET /log-events)", "HTTP 200 containing Security Event 4625", f"HTTP {log_get.status_code}", passed)


    # -------------------------------------------------------------
    # 8. AGENT HEARTBEAT & HEALTH TESTS
    # -------------------------------------------------------------
    print("\n--- 8. AGENT HEARTBEAT & TELEMETRY ---")
    hb_payload = {
        "agent_id": "win-agent-test-01",
        "hostname": "win-soc-agent",
        "ip_address": "192.168.1.105",
        "version": "2.0.0",
        "monitored_folder": "C:\\forensic_test",
        "active_monitors": ["File", "Process", "System", "Network", "USB", "Log"],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    hb_res = client.post("/agent/heartbeat", headers=AGENT_HEADERS, json=hb_payload)
    passed = hb_res.status_code == 200 and hb_res.json().get("status") == "healthy"
    record_test("Agent Heartbeat Transmission (POST /agent/heartbeat)", "HTTP 200 healthy", f"HTTP {hb_res.status_code}", passed)

    status_res = client.get("/agent/status")
    passed = status_res.status_code == 200 and status_res.json().get("status") == "ONLINE"
    record_test("Agent Health Status (GET /agent/status)", "ONLINE status", f"{status_res.json().get('status')}", passed)

    dash_stats = client.get("/dashboard-stats")
    passed = dash_stats.status_code == 200 and dash_stats.json().get("agent_status") == "Connected"
    record_test("Dashboard Telemetry Reflects Connected Agent", "agent_status == 'Connected'", f"{dash_stats.json().get('agent_status')}", passed)


    # -------------------------------------------------------------
    # 9. EVIDENCE CRYPTOGRAPHIC INTEGRITY TESTS
    # -------------------------------------------------------------
    print("\n--- 9. EVIDENCE CRYPTOGRAPHIC INTEGRITY ---")
    test_content = b"CRITICAL FORENSIC EVIDENCE ARTIFACT CONTENT :: CONFIDENTIAL"
    files = {"file": ("forensic_artifact.bin", test_content, "application/octet-stream")}
    hash_gen = client.post("/generate-hash", files=files)
    passed = hash_gen.status_code == 200 and "sha256" in hash_gen.json()
    orig_hash = hash_gen.json().get("sha256")
    record_test("Generate Evidence SHA-256 Hash", "HTTP 200 with SHA-256", f"HTTP {hash_gen.status_code}, sha={orig_hash[:16]}...", passed)

    # Verify Authentic Evidence
    files_auth = {"file": ("forensic_artifact.bin", test_content, "application/octet-stream")}
    verify_auth = client.post("/verify-evidence", files=files_auth)
    passed = verify_auth.status_code == 200 and verify_auth.json().get("status") == "Verified"
    record_test("Verify Authentic Evidence", "Status: Verified", f"{verify_auth.json().get('status')}", passed)

    # Verify Tampered Evidence
    tampered_content = b"CRITICAL FORENSIC EVIDENCE ARTIFACT CONTENT :: TAMPERED WITH"
    files_tampered = {"file": ("forensic_artifact.bin", tampered_content, "application/octet-stream")}
    verify_tampered = client.post("/verify-evidence", files=files_tampered)
    passed = verify_tampered.status_code == 200 and verify_tampered.json().get("status") == "Tampered"
    record_test("Detect Tampered Evidence", "Status: Tampered", f"{verify_tampered.json().get('status')}", passed)


    # -------------------------------------------------------------
    # 10. RECENT ACTIVITY & CORRELATION SEARCH
    # -------------------------------------------------------------
    print("\n--- 10. RECENT ACTIVITY & MULTI-SOURCE SEARCH ---")
    recent_res = client.get("/recent-activity")
    passed = recent_res.status_code == 200 and len(recent_res.json()) > 0
    record_test("Recent Activity Multi-Source Stream", "HTTP 200 non-empty list", f"HTTP {recent_res.status_code}, count={len(recent_res.json())}", passed)

    search_res = client.get("/search?keyword=powershell&category=all")
    passed = search_res.status_code == 200 and any("powershell" in str(r.get("message", "")).lower() for r in search_res.json())
    record_test("Multi-Source Correlation Search (/search)", "HTTP 200 with matching records", f"HTTP {search_res.status_code}, results={len(search_res.json())}", passed)


    # -------------------------------------------------------------
    # SUMMARY
    # -------------------------------------------------------------
    total = len(test_results)
    passed_count = sum(1 for t in test_results if t["passed"])
    failed_count = total - passed_count

    print("\n=================================================================")
    print(f" TEST SUITE SUMMARY: {passed_count}/{total} PASSED ({failed_count} FAILED)")
    print("=================================================================")
    return passed_count == total


if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
