import { test, expect } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { catalogQuery } from "../lib/catalog-query";

function fixture() {
  const db=new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE jobs (id TEXT PRIMARY KEY, employerId TEXT, version INTEGER, status TEXT);
    CREATE TABLE employers (id TEXT PRIMARY KEY, name TEXT, verified INTEGER);
    CREATE TABLE job_reviews (jobId TEXT, version INTEGER, light INTEGER, students INTEGER, channel INTEGER, PRIMARY KEY(jobId,version));
    CREATE TABLE job_worksites (id TEXT PRIMARY KEY,jobId TEXT,city TEXT,address TEXT,lat REAL,lng REAL,confirmed INTEGER);
    INSERT INTO employers VALUES ('e1','Perusahaan Sintetis',1),('e2','Pemberi Kerja Belum Diverifikasi',0);
    INSERT INTO jobs VALUES ('j0','e1',1,'published'),('j1','e1',1,'published'),('j2','e2',2,'held'),('j3','e1',1,'closed');
    INSERT INTO job_reviews VALUES ('j1',1,1,1,1),('j2',1,1,1,1),('j2',2,0,0,0);
    INSERT INTO job_worksites VALUES
      ('z-j1','j1','Bandung','Lokasi tunggal',-6.9,107.6,1),
      ('z-j2','j2','Bandung','Lokasi kedua',-6.92,107.62,1),
      ('a-j2','j2','Bandung','Lokasi pertama menurut ID',-6.91,107.61,0),
      ('0-j3','j3','Bandung','Lokasi milik posisi lain',-6.93,107.63,1);
  `);
  return db;
}

test("catalog keeps jobs without sites, selects one deterministic site and never mixes locations between jobs",()=>{
  const db=fixture();
  try {
    const rows=db.prepare(catalogQuery).all();
    expect(rows.map(row=>row.id)).toEqual(["j0","j1","j2","j3"]);
    expect(rows[0]).toMatchObject({city:null,address:null,lat:null,lng:null,confirmed:null});
    expect(rows[1]).toMatchObject({address:"Lokasi tunggal",confirmed:1,verified:1});
    expect(rows[2]).toMatchObject({address:"Lokasi pertama menurut ID",lat:-6.91,lng:107.61,confirmed:0,verified:0,status:"held"});
    expect(rows[3]).toMatchObject({address:"Lokasi milik posisi lain",status:"closed"});
  } finally {db.close()}
});

test("catalog uses review matching the current version and keeps absent review values null",()=>{
  const db=fixture();
  try {
    const rows=db.prepare(catalogQuery).all();
    expect(rows[0]).toMatchObject({light:null,students:null,channel:null});
    expect(rows[1]).toMatchObject({light:1,students:1,channel:1});
    expect(rows[2]).toMatchObject({version:2,light:0,students:0,channel:0});
    expect(db.prepare(catalogQuery+" LIMIT 1").all()).toHaveLength(1);
  } finally {db.close()}
});
