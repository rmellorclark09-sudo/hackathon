import { readFile } from "fs/promises";
import path from "path";
import type { Doctor, Hospital, Application, CredentialRequirement } from "../types";

const dataDir = path.join(process.cwd(), "data");

async function loadJson<T>(filePath: string): Promise<T> {
  const raw = await readFile(path.join(dataDir, filePath), "utf-8");
  return JSON.parse(raw) as T;
}

export async function getDoctors(): Promise<Doctor[]> {
  const data = await loadJson<{ doctors: Doctor[] }>("samples/doctors.json");
  return data.doctors;
}

export async function getDoctor(doctorId: string): Promise<Doctor | undefined> {
  const doctors = await getDoctors();
  return doctors.find((d) => d.doctor_id === doctorId);
}

export async function getHospitals(): Promise<Hospital[]> {
  const data = await loadJson<{ hospitals: Hospital[] }>("hospitals.json");
  return data.hospitals;
}

export async function getHospital(hospitalId: string): Promise<Hospital | undefined> {
  const hospitals = await getHospitals();
  return hospitals.find((h) => h.hospital_id === hospitalId);
}

export async function getApplications(): Promise<Application[]> {
  const data = await loadJson<{ applications: Application[] }>("samples/applications.json");
  return data.applications;
}

export async function getApplicationsByHospital(hospitalId: string): Promise<Application[]> {
  const apps = await getApplications();
  return apps.filter((a) => a.hospital_id === hospitalId);
}

export async function getApplicationsByDoctor(doctorId: string): Promise<Application[]> {
  const apps = await getApplications();
  return apps.filter((a) => a.doctor_id === doctorId);
}

export async function getCredentialRequirements(): Promise<CredentialRequirement[]> {
  const data = await loadJson<{ credential_types: CredentialRequirement[] }>("credential_requirements.json");
  return data.credential_types;
}
