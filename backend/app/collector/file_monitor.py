from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from datetime import datetime
import time

from app.database.db import file_events
from app.security.hashing import generate_sha256


class FileMonitor(FileSystemEventHandler):

    def on_created(self, event):
        if event.is_directory:
            return

        print(f"[CREATED] {event.src_path}")

        hash_value = generate_sha256(event.src_path)

        file_events.insert_one({
            "event_type": "CREATED",
            "file_path": event.src_path,
            "timestamp": datetime.now(),
            "sha256": hash_value
        })

    def on_modified(self, event):
        if event.is_directory:
            return

        print(f"[MODIFIED] {event.src_path}")

        hash_value = generate_sha256(event.src_path)

        file_events.insert_one({
            "event_type": "MODIFIED",
            "file_path": event.src_path,
            "timestamp": datetime.now(),
            "sha256": hash_value
        })

    def on_deleted(self, event):
        if event.is_directory:
            return

        print(f"[DELETED] {event.src_path}")

        hash_value = generate_sha256(event.src_path)

        file_events.insert_one({
            "event_type": "DELETED",
            "file_path": event.src_path,
            "timestamp": datetime.now(),
            "sha256": hash_value
        })

    def on_moved(self, event):
        if event.is_directory:
            return

        print(f"[MOVED] {event.src_path} -> {event.dest_path}")

        hash_value = generate_sha256(event.dest_path)

        file_events.insert_one({
            "event_type": "MOVED",
            "source_path": event.src_path,
            "destination_path": event.dest_path,
            "timestamp": datetime.now(),
            "sha256": hash_value
        })


if __name__ == "__main__":

    path = input("Enter folder path to monitor: ")

    observer = Observer()
    observer.schedule(FileMonitor(), path, recursive=True)
    observer.start()

    print(f"Monitoring folder: {path}")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        observer.stop()

    observer.join()