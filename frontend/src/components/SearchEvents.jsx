import { useState } from "react";
import api from "../services/api";

function SearchEvents() {

    const [keyword,setKeyword]=useState("");
    const [results,setResults]=useState([]);

    const search=async()=>{

        if(keyword==="") return;

        const res = await api.get(
            `/search?keyword=${keyword}`
        );

        setResults(res.data);
    }

    return(

        <div style={{
            background:"#fff",
            padding:20,
            borderRadius:12,
            marginTop:30
        }}>

            <h2>🔍 Search Events</h2>

            <input
                value={keyword}
                onChange={(e)=>setKeyword(e.target.value)}
                placeholder="Search..."
                style={{
                    width:"80%",
                    padding:10
                }}
            />

            <button
                onClick={search}
                style={{
                    padding:10,
                    marginLeft:10
                }}
            >
                Search
            </button>

            <hr/>

            {
                results.map((r,index)=>(
                    <div key={index}>
                        <b>{r.type}</b><br/>
                        {r.message}<br/>
                        <small>{r.timestamp}</small>
                        <hr/>
                    </div>
                ))
            }

        </div>

    )

}

export default SearchEvents;