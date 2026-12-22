import type { PartyLookup, ProcessLookup } from "@/lib/masterFilters";
import type { OrderOptionItem } from "@/lib/orderOptions";

export type DcCategory =
  | "YARN_FABRIC"
  | "ACCESSORY_STORES"
  | "GARMENT_PIECES"
  | "SHIPMENT";

export interface Lookup {
  id: number;
  name: string;
}

export interface ProgramOption {
  id: number;
  programNo: string;
  status: string;
  orderId?: number | null;
  processId?: number | null;
  partyId?: number | null;
}

export interface ShipmentOption {
  id: number;
  dispatchNo: string;
  orderId?: number | null;
  buyerId?: number | null;
}

export interface ScheduleOption {
  id: number;
  scheduleNo: string;
  orderId?: number | null;
  orderNo: string | null;
  styleNo?: string | null;
  buyerCode?: string | null;
  buyerName?: string | null;
  status: string;
}

export interface DcMasterLookups {
  parties: PartyLookup[];
  setParties: React.Dispatch<React.SetStateAction<PartyLookup[]>>;
  processes: ProcessLookup[];
  setProcesses: React.Dispatch<React.SetStateAction<ProcessLookup[]>>;
  locations: Lookup[];
  setLocations: React.Dispatch<React.SetStateAction<Lookup[]>>;
  orders: OrderOptionItem[];
  programs: ProgramOption[];
  schedules: ScheduleOption[];
  shipments: ShipmentOption[];
  yarnCounts: Lookup[];
  setYarnCounts: React.Dispatch<React.SetStateAction<Lookup[]>>;
  fabrics: Lookup[];
  setFabrics: React.Dispatch<React.SetStateAction<Lookup[]>>;
  accessories: Lookup[];
  setAccessories: React.Dispatch<React.SetStateAction<Lookup[]>>;
  colors: Lookup[];
  setColors: React.Dispatch<React.SetStateAction<Lookup[]>>;
  dias: Lookup[];
  setDias: React.Dispatch<React.SetStateAction<Lookup[]>>;
  colorCombos: Lookup[];
  setColorCombos: React.Dispatch<React.SetStateAction<Lookup[]>>;
  sizes: Lookup[];
  setSizes: React.Dispatch<React.SetStateAction<Lookup[]>>;
  lines: Lookup[];
  setLines: React.Dispatch<React.SetStateAction<Lookup[]>>;
  shifts: Lookup[];
  setShifts: React.Dispatch<React.SetStateAction<Lookup[]>>;
  countries: Lookup[];
  setCountries: React.Dispatch<React.SetStateAction<Lookup[]>>;
  ports: Lookup[];
  setPorts: React.Dispatch<React.SetStateAction<Lookup[]>>;
}
