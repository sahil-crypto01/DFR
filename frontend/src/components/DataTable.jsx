import "../styles/table.css";

function DataTable({
  title,
  columns,
  data,
  loading,
  onRefresh,
}) {
  return (
    <div className="table-container">

      <div className="table-header">

        <h2>{title}</h2>

        <button className="refresh-btn" onClick={onRefresh} type="button">
          🔄 Refresh
        </button>

      </div>


      {loading ? (

        <div className="loading">
          Loading...
        </div>

      ) : (

        <table>

          <thead>

            <tr>

              {columns.map((col) => (
                <th key={col}>
                  {col}
                </th>
              ))}

            </tr>

          </thead>

          <tbody>

            {data.length === 0 ? (

              <tr>

                <td
                  colSpan={columns.length}
                  style={{
                    textAlign: "center",
                    padding: "20px",
                  }}
                >
                  No Data Found
                </td>

              </tr>

            ) : (

              data.map((row, index) => (

                <tr key={index}>

                  {Object.values(row).map((value, i) => (

                    <td key={i}>
                      {String(value)}
                    </td>

                  ))}

                </tr>

              ))

            )}

          </tbody>

        </table>

      )}

    </div>
  );
}

export default DataTable;