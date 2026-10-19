import { useEffect, useState } from "react";
import api from "../services/api";

function ProcessMonitor() {

    const [processes, setProcesses] = useState([]);

    useEffect(() => {
        let isMounted = true;
        let timerId = null;
        let isFetching = false;

        const fetchProcesses = async () => {
            if (isFetching) return;
            isFetching = true;
            try {
                const res = await api.get("/process-events");
                if (isMounted && Array.isArray(res.data)) {
                    setProcesses(res.data);
                }
            } catch (err) {
                console.error("Process fetch error:", err);
            } finally {
                isFetching = false;
                if (isMounted) {
                    timerId = setTimeout(fetchProcesses, 5000);
                }
            }
        };

        fetchProcesses();

        return () => {
            isMounted = false;
            if (timerId) clearTimeout(timerId);
        };
    }, []);


    return (

        <div className="container mt-4">

            <h2>Live Process Monitor</h2>

            <table className="table table-bordered table-striped">

                <thead>

                    <tr>
                        <th>PID</th>
                        <th>Process</th>
                        <th>CPU %</th>
                        <th>Memory (MB)</th>
                        <th>Status</th>
                        <th>Risk</th>
                    </tr>

                </thead>

                <tbody>

                    {processes.map((p, index) => (

                        <tr key={index}>

                            <td>{p.pid}</td>

                            <td>{p.name}</td>

                            <td>{p.cpu_usage}</td>

                            <td>{p.memory_mb}</td>

                            <td>{p.status}</td>

                            <td>

                                {p.risk === "High" && (
                                    <span className="badge bg-danger">
                                        High
                                    </span>
                                )}

                                {p.risk === "Medium" && (
                                    <span className="badge bg-warning text-dark">
                                        Medium
                                    </span>
                                )}

                                {p.risk === "Low" && (
                                    <span className="badge bg-success">
                                        Low
                                    </span>
                                )}

                            </td>

                        </tr>

                    ))}

                </tbody>

            </table>

        </div>

    );

}

export default ProcessMonitor;