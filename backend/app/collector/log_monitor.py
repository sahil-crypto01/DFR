import time
from datetime import datetime

from app.database.db import log_events


LOG_FILE = "/var/log/auth.log"


def read_logs():

    try:
        with open(LOG_FILE, "r") as file:

            lines = file.readlines()

            last_lines = lines[-10:]

            for line in last_lines:

                data = {
                    "log": line.strip(),
                    "timestamp": datetime.now()
                }

                log_events.insert_one(data)

                print("\n========== LOG ==========")
                print(line.strip())
                print("=========================")

    except Exception as e:
        print(e)


if __name__ == "__main__":

    while True:
        read_logs()
        time.sleep(30)