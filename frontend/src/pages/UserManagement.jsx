import { useEffect, useState } from "react";
import api from "../services/api";

function UserManagement() {
  const [users, setUsers] = useState([]);

  const [form, setForm] = useState({
    username: "",
    password: "",
    role: "Investigator",
    status: "Active",
  });

  const loadUsers = () => {
    api.get("/users")
      .then((res) => setUsers(res.data))
      .catch((err) => console.log(err));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const addUser = async () => {
    try {
      await api.post("/users", form);

      setForm({
        username: "",
        password: "",
        role: "Investigator",
        status: "Active",
      });

      loadUsers();
    } catch (err) {
      alert(err.response?.data?.detail || "Error");
    }
  };

  const deleteUser = async (id) => {
    if (!window.confirm("Delete this user?")) return;

    await api.delete(
      `/users/${id}`
    );

    loadUsers();
  };

  return (
    <div>

      <h2>User Management</h2>

      <br />

      <div className="card">

        <input
          placeholder="Username"
          value={form.username}
          onChange={(e)=>
            setForm({...form, username:e.target.value})
          }
        />

        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(e)=>
            setForm({...form,password:e.target.value})
          }
        />

        <select
          value={form.role}
          onChange={(e)=>
            setForm({...form,role:e.target.value})
          }
        >
          <option>Administrator</option>
          <option>Investigator</option>
          <option>Analyst</option>
        </select>

        <select
          value={form.status}
          onChange={(e)=>
            setForm({...form,status:e.target.value})
          }
        >
          <option>Active</option>
          <option>Inactive</option>
        </select>

        <button onClick={addUser}>
          Add User
        </button>

      </div>

      <br />

      <table className="table">

        <thead>
          <tr>
            <th>Username</th>
            <th>Role</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>

          {users.map((u)=>(
            <tr key={u._id}>

              <td>{u.username}</td>

              <td>{u.role}</td>

              <td>{u.status}</td>

              <td>

                <button
                  onClick={()=>deleteUser(u._id)}
                >
                  Delete
                </button>

              </td>

            </tr>
          ))}

        </tbody>

      </table>

    </div>
  );
}

export default UserManagement;