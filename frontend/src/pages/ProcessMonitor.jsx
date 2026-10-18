import { useEffect, useState } from "react";
import api from "../services/api";

function ProcessMonitor() {

    const [processes, setProcesses] = useState([]);

    useEffect(() => {

        fetchProcesses();

        const interval = setInterval(fetchProcesses, 5000);

        return () => clearInterval(interval);

    }, []);

    const fetchProcesses = async () => {

        try {

            const res = await api.get(
                "/process-events"
            );

            setProcesses(res.data);

        } catch (err) {

            console.log(err);

        }

    };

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