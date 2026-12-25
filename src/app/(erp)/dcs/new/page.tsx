"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Layers, Package, Scissors, Truck } from "lucide-react";
import { type PartyLookup, type ProcessLookup } from "@/lib/masterFilters";
import { type OrderOptionItem } from "@/lib/orderOptions";
import { useToast } from "@/components/ui/ToastProvider";
import { WorkspaceTabs } from "@/components/ui/tabs";
import { EntryPageShell } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";
import type { DcCategory, DcMasterLookups, Lookup, ProgramOption, ScheduleOption, ShipmentOption } from "@/components/dcs/types";
import { YarnFabricDcForm, type YarnFabricDcState } from "@/components/dcs/YarnFabricDcForm";
import { StoreIssueDcForm, type StoreIssueDcState } from "@/components/dcs/StoreIssueDcForm";
import { PieceDcForm, type PieceDcState } from "@/components/dcs/PieceDcForm";
import { ShipmentDcForm, type ShipmentDcState } from "@/components/dcs/ShipmentDcForm";

const VALID_TYPES: DcCategory[] = ["YARN_FABRIC", "ACCESSORY_STORES", "GARMENT_PIECES", "SHIPMENT"];

const DC_TABS: {
  value: DcCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "YARN_FABRIC", label: "Yarn & Fabric", icon: Layers },
  { value: "ACCESSORY_STORES", label: "Accessories & Stores", icon: Package },
  { value: "GARMENT_PIECES", label: "Garment Pieces", icon: Scissors },
  { value: "SHIPMENT", label: "Buyer Shipment", icon: Truck },
];

function NewDcInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramType = searchParams.get("type") as DcCategory | null;
  const [selectedType, setSelectedType] = useState<DcCategory | null>(
    paramType && VALID_TYPES.includes(paramType) ? paramType : null
  );
  const toast = useToast();

  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const yfDraft = useFormDraft<YarnFabricDcState>("/dcs/new:yf", {
    dcDate: today,
    direction: "OUTWARD",
    fromProcessId: 0,
    fromPartyId: 0,
    processId: 0,
    partyId: 0,
    programId: 0,
    toProgramId: 0,
    orderId: 0,
    locationId: 0,
    stockDomain: "YARN",
    partyDcNo: "",
    vehicleNo: "",
    headLotNo: "",
    items: [{ yarnCountId: 0, fabricId: 0, colorId: 0, diaId: 0, lotNo: "", bagsOrRolls: "", netWeightKgs: "" }],
  });
  const storeDraft = useFormDraft<StoreIssueDcState>("/dcs/new:store", {
    issueDate: today,
    issueType: "STORE_ISSUE",
    stockDomain: "ACCESSORY",
    partyId: 0,
    orderId: 0,
    locationId: 0,
    vehicleNo: "",
    remarks: "",
    items: [{ accessoryId: 0, yarnCountId: 0, fabricId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }],
  });
  const pcsDraft = useFormDraft<PieceDcState>("/dcs/new:pcs", {
    docDate: today,
    movementType: "PIECE_DELIVERY",
    isInside: true,
    fromPartyId: 0,
    partyId: 0,
    productionLineId: 0,
    shiftId: 0,
    orderId: 0,
    fromProcessId: 0,
    toProcessId: 0,
    bundles: "",
    weightKgs: "",
    bundleCode: "",
    partyDcNo: "",
    vehicleNo: "",
    items: [{ colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" }],
  });
  const shipDraft = useFormDraft<ShipmentDcState>("/dcs/new:ship", {
    kind: "DISPATCH",
    dispatchDate: today,
    scheduleId: 0,
    shipmentId: 0,
    orderId: 0,
    buyerId: 0,
    transporterId: 0,
    countryId: 0,
    portId: 0,
    vehicleNo: "",
    containerNo: "",
    partyDcNo: "",
    reason: "",
    grossWeightKgs: "",
    netWeightKgs: "",
    items: [{ colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
  });

  const dcType: DcCategory =
    selectedType ??
    (yfDraft.isDirty
      ? "YARN_FABRIC"
      : storeDraft.isDirty
        ? "ACCESSORY_STORES"
        : pcsDraft.isDirty
          ? "GARMENT_PIECES"
          : shipDraft.isDirty
            ? "SHIPMENT"
            : "YARN_FABRIC");

  const draftByType: Record<DcCategory, boolean> = {
    YARN_FABRIC: yfDraft.isDirty,
    ACCESSORY_STORES: storeDraft.isDirty,
    GARMENT_PIECES: pcsDraft.isDirty,
    SHIPMENT: shipDraft.isDirty,
  };

  function handleSelectType(next: DcCategory) {
    setSelectedType(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("type", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  const isDirty = yfDraft.isDirty || storeDraft.isDirty || pcsDraft.isDirty || shipDraft.isDirty;
  function clearAllDrafts() {
    yfDraft.clearDraft();
    storeDraft.clearDraft();
    pcsDraft.clearDraft();
    shipDraft.clearDraft();
  }

  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [shipments, setShipments] = useState<ShipmentOption[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/dispatch/schedules").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/dispatch/shipments").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData, pData, sData, shData]) => {
      if (bData) {
        setParties(bData.parties ?? []);
        setProcesses(bData.processes ?? []);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts ?? []);
        setFabrics(bData.fabrics ?? []);
        setAccessories(bData.accessories ?? []);
        setColors(bData.colors ?? []);
        setDias(bData.diameters ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
        setCountries(bData.countries ?? []);
        setPorts(bData.ports ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
      if (pData) setPrograms(pData.programs ?? []);
      if (sData) setSchedules(sData.schedules ?? []);
      if (shData) setShipments(shData.shipments ?? []);
    });
  }, []);

  const lookups: DcMasterLookups = {
    parties, setParties,
    processes, setProcesses,
    locations, setLocations,
    orders,
    programs,
    schedules,
    shipments,
    yarnCounts, setYarnCounts,
    fabrics, setFabrics,
    accessories, setAccessories,
    colors, setColors,
    dias, setDias,
    colorCombos, setColorCombos,
    sizes, setSizes,
    lines, setLines,
    shifts, setShifts,
    countries, setCountries,
    ports, setPorts,
  };

  async function submitYfDc(e: React.FormEvent) {
    e.preventDefault();
    const yfForm = yfDraft.value;
    const isInward = yfForm.direction === "INWARD";
    const isInterProcess = yfForm.direction === "INTER_PROCESS";
    if (isInterProcess && (!yfForm.fromProcessId || !yfForm.fromPartyId)) {
      toast.error("Please select From Process and From Job Worker for inter-process transfer.");
      return;
    }
    const res = await fetch("/api/v1/yarn-fabric/dcs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...yfForm,
        direction: yfForm.direction ?? "OUTWARD",
        fromProcessId: isInterProcess ? yfForm.fromProcessId || null : null,
        fromPartyId: isInterProcess ? yfForm.fromPartyId || null : null,
        toProgramId: isInterProcess ? yfForm.toProgramId || null : null,
        partyDcNo: isInward || isInterProcess ? yfForm.partyDcNo || null : null,
        programId: yfForm.programId || null,
        orderId: yfForm.orderId || null,
        locationId: isInward || isInterProcess ? null : yfForm.locationId || null,
        toLocationId: isInward && !isInterProcess ? yfForm.locationId || null : null,
        items: yfForm.items.map((i) => ({
          ...i,
          bagsOrRolls: Number(i.bagsOrRolls || 0),
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          colorId: i.colorId || null,
          diaId: i.diaId || null,
          netWeightKgs: i.netWeightKgs || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save Yarn/Fabric DC");
      return;
    }
    toast.success(
      `${isInterProcess ? "Inter-Process Transfer" : isInward ? "Received Inward" : "Issued Outward"} Yarn/Fabric DC ${data.dc.dcNo} (Stock ledger & Program synced)`
    );
    yfDraft.clearDraft();
    router.push("/dcs");
  }

  async function submitStoreDc(e: React.FormEvent) {
    e.preventDefault();
    const storeForm = storeDraft.value;
    const isInward = storeForm.issueType === "STORE_RETURN";
    const res = await fetch("/api/v1/procurement/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...storeForm,
        partyId: storeForm.partyId || null,
        orderId: storeForm.orderId || null,
        locationId: storeForm.locationId || null,
        vehicleNo: storeForm.vehicleNo || null,
        remarks: storeForm.remarks || null,
        items: storeForm.items.map((i) => ({
          ...i,
          accessoryId: i.accessoryId || null,
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save Stores/Accessory DC");
      return;
    }
    toast.success(
      `${isInward ? "Received Store Return" : "Issued Stores"} DC ${data.issue.issueNo} (Stock ledger updated)`
    );
    storeDraft.clearDraft();
    router.push("/dcs");
  }

  async function submitPieceDc(e: React.FormEvent) {
    e.preventDefault();
    const pcsForm = pcsDraft.value;
    const isReceipt = pcsForm.movementType.endsWith("_RECEIPT");
    const isInterProcess = pcsForm.movementType === "INTER_PROCESS_TRANSFER";
    if (isInterProcess && (!pcsForm.fromProcessId || !pcsForm.fromPartyId || !pcsForm.partyId)) {
      toast.error("Please select From Process, From Contractor, and To Contractor.");
      return;
    }
    const res = await fetch("/api/v1/production/pieces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...pcsForm,
        isInside: isInterProcess ? false : pcsForm.isInside,
        fromPartyId: isInterProcess ? pcsForm.fromPartyId || null : null,
        partyId: pcsForm.partyId || null,
        productionLineId: pcsForm.productionLineId || null,
        shiftId: pcsForm.shiftId || null,
        fromProcessId: isReceipt ? null : pcsForm.fromProcessId || null,
        bundles: Number(pcsForm.bundles || 0),
        weightKgs: pcsForm.weightKgs || "0",
        bundleCode: pcsForm.bundleCode || null,
        partyDcNo: (isReceipt || isInterProcess) && !pcsForm.isInside ? pcsForm.partyDcNo || null : null,
        vehicleNo: !pcsForm.isInside || isInterProcess ? pcsForm.vehicleNo || null : null,
        items: pcsForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          goodQty: Number(i.goodQty || 0),
          mistakeQty: isReceipt ? Number(i.mistakeQty || 0) : 0,
          ratePerPc: !pcsForm.isInside || isInterProcess ? i.ratePerPc || "0" : "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save Piece DC");
      return;
    }
    toast.success(
      `${isInterProcess ? "Inter-Process Transfer" : isReceipt ? "Received" : "Issued"} Piece DC ${data.movement.docNo} (Piece WIP ledger updated)`
    );
    pcsDraft.clearDraft();
    router.push("/dcs");
  }

  async function submitShipmentDc(e: React.FormEvent) {
    e.preventDefault();
    const shipForm = shipDraft.value;
    const isReturn = shipForm.kind === "RETURN";
    const payload = isReturn
      ? {
          kind: "RETURN",
          returnDate: shipForm.dispatchDate,
          shipmentId: shipForm.shipmentId || null,
          orderId: shipForm.orderId,
          transporterId: shipForm.transporterId || null,
          partyDcNo: shipForm.partyDcNo || null,
          reason: shipForm.reason || null,
          items: shipForm.items.map((i) => ({
            colorComboId: i.colorComboId || null,
            sizeId: i.sizeId || null,
            pcs: Number(i.pcs),
          })),
        }
      : {
          kind: "DISPATCH",
          dispatchDate: shipForm.dispatchDate,
          scheduleId: shipForm.scheduleId || null,
          orderId: shipForm.orderId,
          buyerId: shipForm.buyerId,
          transporterId: shipForm.transporterId || null,
          countryId: shipForm.countryId || null,
          portId: shipForm.portId || null,
          vehicleNo: shipForm.vehicleNo || null,
          containerNo: shipForm.containerNo || null,
          grossWeightKgs: shipForm.grossWeightKgs || "0",
          netWeightKgs: shipForm.netWeightKgs || "0",
          items: shipForm.items.map((i) => ({
            colorComboId: i.colorComboId || null,
            sizeId: i.sizeId || null,
            cartons: Number(i.cartons || 0),
            pcs: Number(i.pcs),
          })),
        };

    const res = await fetch("/api/v1/dispatch/shipments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save Shipment DC");
      return;
    }
    const docNo = isReturn ? data.shipmentReturn?.returnNo : data.shipment?.dispatchNo;
    toast.success(
      `${isReturn ? "Received Buyer Return" : "Issued Shipment Dispatch"} DC ${docNo ?? ""} (Packing WIP synced)`
    );
    shipDraft.clearDraft();
    router.push("/dcs");
  }

  return (
    <EntryPageShell
      title="Issue Delivery Challan"
      recordsHref="/dcs"
      recordsLabel="DC Register"
      isDirty={isDirty}
      onDiscardDraft={clearAllDrafts}
      maxWidth="max-w-6xl"
    >
      <WorkspaceTabs
        ariaLabel="Delivery challan type"
        value={dcType}
        onChange={handleSelectType}
        className="-mt-1"
        options={DC_TABS.map((t) => ({
          ...t,
          hasDraft: draftByType[t.value],
        }))}
      />

      {dcType === "YARN_FABRIC" && (
        <YarnFabricDcForm
          lookups={lookups}
          yfForm={yfDraft.value}
          setYfForm={yfDraft.setValue}
          onSubmit={submitYfDc}
        />
      )}
      {dcType === "ACCESSORY_STORES" && (
        <StoreIssueDcForm
          lookups={lookups}
          storeForm={storeDraft.value}
          setStoreForm={storeDraft.setValue}
          onSubmit={submitStoreDc}
        />
      )}
      {dcType === "GARMENT_PIECES" && (
        <PieceDcForm
          lookups={lookups}
          pcsForm={pcsDraft.value}
          setPcsForm={pcsDraft.setValue}
          onSubmit={submitPieceDc}
        />
      )}
      {dcType === "SHIPMENT" && (
        <ShipmentDcForm
          lookups={lookups}
          shipForm={shipDraft.value}
          setShipForm={shipDraft.setValue}
          onSubmit={submitShipmentDc}
        />
      )}
    </EntryPageShell>
  );
}

export default function NewDcPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading DC entry form...</div>}>
      <NewDcInner />
    </Suspense>
  );
}
