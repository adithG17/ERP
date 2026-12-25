import { NextResponse } from "next/server";
import { asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import {
  accessories,
  colors,
  diameters,
  fabrics,
  locations,
  parties,
  processes,
  sizes,
  yarnCounts,
} from "@/modules/02-masters/schema";
import {
  orderBudgets,
  orderGarmentProcessSequence,
  orders,
  orderTaTasks,
} from "@/modules/03-merchandising/schema";
import {
  jobWorkClosures,
  jobWorkDcItems,
  jobWorkDcs,
  yarnFabricProgramItems,
  yarnFabricPrograms,
} from "@/modules/04-yarn-fabric/schema";
import {
  goodsReceipts,
  materialRequisitions,
  purchaseOrders,
  stockLedger,
  storeIssueItems,
  storeIssues,
} from "@/modules/05-procurement-stores/schema";
import {
  cuttingEntries,
  cuttingEntryPcs,
  pieceLedger,
  pieceMovementItems,
  pieceMovements,
  productionJobOrderItems,
  productionJobOrders,
  qualityInspections,
} from "@/modules/06-production-cmt/schema";
import { shipments, shipmentSchedules } from "@/modules/07-dispatch/schema";
import { billItems, bills, debitNotes } from "@/modules/08-billing/schema";

const supplierAlias = alias(parties, "ord_sum_supplier");
const buyerAlias = alias(parties, "ord_sum_buyer");
const fromPartyAlias = alias(parties, "ord_sum_from_party");
const fromProcAlias = alias(processes, "ord_sum_from_proc");

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("03-merchandising", "orders", "view");
    const { id } = await context.params;
    const orderId = Number(id);
    if (!orderId) {
      return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
    }

    const [order] = await db
      .select({
        id: orders.id,
        orderNo: orders.orderNo,
        buyerRefNo: orders.buyerRefNo,
        styleNo: orders.styleNo,
        orderDate: orders.orderDate,
        deliveryDate: orders.deliveryDate,
        buyerCode: buyerAlias.code,
        buyerName: buyerAlias.name,
        totalOrderQty: orders.totalOrderQty,
        totalProdQty: orders.totalProdQty,
        status: orders.status,
        budgetStatus: orders.budgetStatus,
      })
      .from(orders)
      .leftJoin(buyerAlias, eq(orders.buyerId, buyerAlias.id))
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const [
      budgetRow,
      stockBalances,
      stockTxns,
      pos,
      allReqs,
      grns,
      dcs,
      dcItems,
      yfPrograms,
      progItems,
      closures,
      issues,
      issueLines,
      cmtSequence,
      cuttings,
      cutPcs,
      jobOrders,
      jobOrderItems,
      movements,
      movementItems,
      wipRows,
      qcRows,
      orderBills,
      allBillItems,
      orderDebits,
      schedules,
      orderShipments,
      taTasks,
    ] = await Promise.all([
      db.select().from(orderBudgets).where(eq(orderBudgets.orderId, orderId)).limit(1),
      db
        .select({
          stockDomain: stockLedger.stockDomain,
          locationName: locations.name,
          partyName: parties.name,
          yarnCountName: yarnCounts.name,
          fabricName: fabrics.name,
          accessoryName: accessories.name,
          colorName: colors.name,
          sizeName: sizes.name,
          diaName: diameters.name,
          lotNo: stockLedger.lotNo,
          itemDescription: stockLedger.itemDescription,
          balanceQty: sql<string>`coalesce(sum(${stockLedger.qtyDelta}), 0)::text`,
        })
        .from(stockLedger)
        .leftJoin(locations, eq(stockLedger.locationId, locations.id))
        .leftJoin(parties, eq(stockLedger.partyId, parties.id))
        .leftJoin(yarnCounts, eq(stockLedger.yarnCountId, yarnCounts.id))
        .leftJoin(fabrics, eq(stockLedger.fabricId, fabrics.id))
        .leftJoin(accessories, eq(stockLedger.accessoryId, accessories.id))
        .leftJoin(colors, eq(stockLedger.colorId, colors.id))
        .leftJoin(sizes, eq(stockLedger.sizeId, sizes.id))
        .leftJoin(diameters, eq(stockLedger.diaId, diameters.id))
        .where(eq(stockLedger.orderId, orderId))
        .groupBy(
          stockLedger.stockDomain,
          locations.name,
          parties.name,
          yarnCounts.name,
          fabrics.name,
          accessories.name,
          colors.name,
          sizes.name,
          diameters.name,
          stockLedger.lotNo,
          stockLedger.itemDescription
        )
        .having(sql`sum(${stockLedger.qtyDelta}) <> 0`),
      db
        .select({
          id: stockLedger.id,
          txnDate: stockLedger.txnDate,
          stockDomain: stockLedger.stockDomain,
          txnType: stockLedger.txnType,
          refDocNo: stockLedger.refDocNo,
          partyName: parties.name,
          yarnCountName: yarnCounts.name,
          fabricName: fabrics.name,
          accessoryName: accessories.name,
          colorName: colors.name,
          itemDescription: stockLedger.itemDescription,
          qtyDelta: stockLedger.qtyDelta,
        })
        .from(stockLedger)
        .leftJoin(parties, eq(stockLedger.partyId, parties.id))
        .leftJoin(yarnCounts, eq(stockLedger.yarnCountId, yarnCounts.id))
        .leftJoin(fabrics, eq(stockLedger.fabricId, fabrics.id))
        .leftJoin(accessories, eq(stockLedger.accessoryId, accessories.id))
        .leftJoin(colors, eq(stockLedger.colorId, colors.id))
        .where(eq(stockLedger.orderId, orderId))
        .orderBy(desc(stockLedger.id))
        .limit(100),
      db
        .select({
          id: purchaseOrders.id,
          poNo: purchaseOrders.poNo,
          poDate: purchaseOrders.poDate,
          poDomain: purchaseOrders.poDomain,
          requisitionId: purchaseOrders.requisitionId,
          supplierName: supplierAlias.name,
          netAmount: purchaseOrders.netAmount,
          status: purchaseOrders.status,
        })
        .from(purchaseOrders)
        .leftJoin(supplierAlias, eq(purchaseOrders.supplierId, supplierAlias.id))
        .where(eq(purchaseOrders.orderId, orderId))
        .orderBy(desc(purchaseOrders.poDate)),
      db
        .select({ id: materialRequisitions.id, reqNo: materialRequisitions.reqNo })
        .from(materialRequisitions)
        .where(eq(materialRequisitions.orderId, orderId)),
      db
        .select({
          id: goodsReceipts.id,
          grnNo: goodsReceipts.grnNo,
          grnDate: goodsReceipts.grnDate,
          grnType: goodsReceipts.grnType,
          stockDomain: goodsReceipts.stockDomain,
          poId: goodsReceipts.poId,
          dcId: goodsReceipts.dcId,
          partyDcNo: goodsReceipts.partyDcNo,
          partyName: parties.name,
        })
        .from(goodsReceipts)
        .leftJoin(parties, eq(goodsReceipts.partyId, parties.id))
        .where(eq(goodsReceipts.orderId, orderId))
        .orderBy(desc(goodsReceipts.grnDate)),
      db
        .select({
          id: jobWorkDcs.id,
          dcNo: jobWorkDcs.dcNo,
          dcDate: jobWorkDcs.dcDate,
          direction: jobWorkDcs.direction,
          stockDomain: jobWorkDcs.stockDomain,
          programId: jobWorkDcs.programId,
          toProgramId: jobWorkDcs.toProgramId,
          partyDcNo: jobWorkDcs.partyDcNo,
          fromProcessName: fromProcAlias.name,
          fromPartyName: fromPartyAlias.name,
          processName: processes.name,
          partyName: parties.name,
          status: jobWorkDcs.status,
        })
        .from(jobWorkDcs)
        .leftJoin(fromProcAlias, eq(jobWorkDcs.fromProcessId, fromProcAlias.id))
        .leftJoin(fromPartyAlias, eq(jobWorkDcs.fromPartyId, fromPartyAlias.id))
        .leftJoin(processes, eq(jobWorkDcs.processId, processes.id))
        .leftJoin(parties, eq(jobWorkDcs.partyId, parties.id))
        .where(eq(jobWorkDcs.orderId, orderId))
        .orderBy(desc(jobWorkDcs.dcDate)),
      db
        .select({
          dcId: jobWorkDcItems.dcId,
          netWeightKgs: jobWorkDcItems.netWeightKgs,
        })
        .from(jobWorkDcItems)
        .innerJoin(jobWorkDcs, eq(jobWorkDcItems.dcId, jobWorkDcs.id))
        .where(eq(jobWorkDcs.orderId, orderId)),
      db
        .select({
          id: yarnFabricPrograms.id,
          programNo: yarnFabricPrograms.programNo,
          programDate: yarnFabricPrograms.programDate,
          processId: yarnFabricPrograms.processId,
          processName: processes.name,
          partyName: parties.name,
          status: yarnFabricPrograms.status,
        })
        .from(yarnFabricPrograms)
        .leftJoin(processes, eq(yarnFabricPrograms.processId, processes.id))
        .leftJoin(parties, eq(yarnFabricPrograms.partyId, parties.id))
        .where(eq(yarnFabricPrograms.orderId, orderId))
        .orderBy(desc(yarnFabricPrograms.programDate)),
      db
        .select({
          programId: yarnFabricProgramItems.programId,
          progKgs: yarnFabricProgramItems.progKgs,
        })
        .from(yarnFabricProgramItems)
        .innerJoin(yarnFabricPrograms, eq(yarnFabricProgramItems.programId, yarnFabricPrograms.id))
        .where(eq(yarnFabricPrograms.orderId, orderId)),
      db
        .select({
          id: jobWorkClosures.id,
          closureNo: jobWorkClosures.closureNo,
          closureDate: jobWorkClosures.closureDate,
          programId: jobWorkClosures.programId,
          dcId: jobWorkClosures.dcId,
          sentKgs: jobWorkClosures.sentKgs,
          receivedKgs: jobWorkClosures.receivedKgs,
          lossPct: jobWorkClosures.lossPct,
          processName: processes.name,
          partyName: parties.name,
        })
        .from(jobWorkClosures)
        .leftJoin(processes, eq(jobWorkClosures.processId, processes.id))
        .leftJoin(parties, eq(jobWorkClosures.partyId, parties.id))
        .where(eq(jobWorkClosures.orderId, orderId))
        .orderBy(desc(jobWorkClosures.closureDate)),
      db
        .select({
          id: storeIssues.id,
          issueNo: storeIssues.issueNo,
          issueDate: storeIssues.issueDate,
          issueType: storeIssues.issueType,
          stockDomain: storeIssues.stockDomain,
          partyName: parties.name,
        })
        .from(storeIssues)
        .leftJoin(parties, eq(storeIssues.partyId, parties.id))
        .where(eq(storeIssues.orderId, orderId))
        .orderBy(desc(storeIssues.issueDate)),
      db
        .select({
          issueId: storeIssueItems.issueId,
          qty: storeIssueItems.qty,
        })
        .from(storeIssueItems)
        .innerJoin(storeIssues, eq(storeIssueItems.issueId, storeIssues.id))
        .where(eq(storeIssues.orderId, orderId)),
      db
        .select({
          id: orderGarmentProcessSequence.id,
          seqNo: orderGarmentProcessSequence.seqNo,
          processId: orderGarmentProcessSequence.processId,
          processName: processes.name,
          ratePerPcs: orderGarmentProcessSequence.ratePerPcs,
          rateType: orderGarmentProcessSequence.rateType,
        })
        .from(orderGarmentProcessSequence)
        .leftJoin(processes, eq(orderGarmentProcessSequence.processId, processes.id))
        .where(eq(orderGarmentProcessSequence.orderId, orderId))
        .orderBy(asc(orderGarmentProcessSequence.seqNo)),
      db
        .select({
          id: cuttingEntries.id,
          cutNo: cuttingEntries.cutNo,
          cutDate: cuttingEntries.cutDate,
          partyName: parties.name,
        })
        .from(cuttingEntries)
        .leftJoin(parties, eq(cuttingEntries.partyId, parties.id))
        .where(eq(cuttingEntries.orderId, orderId))
        .orderBy(desc(cuttingEntries.cutDate)),
      db
        .select({
          cuttingEntryId: cuttingEntryPcs.cuttingEntryId,
          cutQty: cuttingEntryPcs.cutQty,
        })
        .from(cuttingEntryPcs)
        .innerJoin(cuttingEntries, eq(cuttingEntryPcs.cuttingEntryId, cuttingEntries.id))
        .where(eq(cuttingEntries.orderId, orderId)),
      db
        .select({
          id: productionJobOrders.id,
          jobNo: productionJobOrders.jobNo,
          jobDate: productionJobOrders.jobDate,
          jobType: productionJobOrders.jobType,
          processId: productionJobOrders.processId,
          partyName: parties.name,
          processName: processes.name,
          ratePerPc: productionJobOrders.ratePerPc,
          status: productionJobOrders.status,
        })
        .from(productionJobOrders)
        .leftJoin(parties, eq(productionJobOrders.partyId, parties.id))
        .leftJoin(processes, eq(productionJobOrders.processId, processes.id))
        .where(eq(productionJobOrders.orderId, orderId))
        .orderBy(desc(productionJobOrders.jobDate)),
      db
        .select({
          jobOrderId: productionJobOrderItems.jobOrderId,
          qtyPcs: productionJobOrderItems.qtyPcs,
        })
        .from(productionJobOrderItems)
        .innerJoin(
          productionJobOrders,
          eq(productionJobOrderItems.jobOrderId, productionJobOrders.id)
        )
        .where(eq(productionJobOrders.orderId, orderId)),
      db
        .select({
          id: pieceMovements.id,
          docNo: pieceMovements.docNo,
          docDate: pieceMovements.docDate,
          movementType: pieceMovements.movementType,
          partyDcNo: pieceMovements.partyDcNo,
          fromPartyName: fromPartyAlias.name,
          partyName: parties.name,
          fromProcessName: fromProcAlias.name,
          toProcessName: processes.name,
        })
        .from(pieceMovements)
        .leftJoin(fromPartyAlias, eq(pieceMovements.fromPartyId, fromPartyAlias.id))
        .leftJoin(parties, eq(pieceMovements.partyId, parties.id))
        .leftJoin(fromProcAlias, eq(pieceMovements.fromProcessId, fromProcAlias.id))
        .leftJoin(processes, eq(pieceMovements.toProcessId, processes.id))
        .where(eq(pieceMovements.orderId, orderId))
        .orderBy(desc(pieceMovements.docDate)),
      db
        .select({
          movementId: pieceMovementItems.movementId,
          goodQty: pieceMovementItems.goodQty,
          mistakeQty: pieceMovementItems.mistakeQty,
        })
        .from(pieceMovementItems)
        .innerJoin(pieceMovements, eq(pieceMovementItems.movementId, pieceMovements.id))
        .where(eq(pieceMovements.orderId, orderId)),
      db
        .select({
          processId: pieceLedger.processId,
          processName: processes.name,
          isRejected: pieceLedger.isRejected,
          balancePcs: sql<number>`coalesce(sum(${pieceLedger.qtyDelta}), 0)::int`,
        })
        .from(pieceLedger)
        .leftJoin(processes, eq(pieceLedger.processId, processes.id))
        .where(eq(pieceLedger.orderId, orderId))
        .groupBy(pieceLedger.processId, processes.name, pieceLedger.isRejected)
        .having(sql`sum(${pieceLedger.qtyDelta}) <> 0`),
      db
        .select({
          id: qualityInspections.id,
          inspectionNo: qualityInspections.inspectionNo,
          inspectionDate: qualityInspections.inspectionDate,
          inspectionType: qualityInspections.inspectionType,
          checkedQty: qualityInspections.checkedQty,
          passedQty: qualityInspections.passedQty,
          rejectedQty: qualityInspections.rejectedQty,
          result: qualityInspections.result,
        })
        .from(qualityInspections)
        .where(eq(qualityInspections.orderId, orderId))
        .orderBy(desc(qualityInspections.inspectionDate)),
      db
        .select({
          id: bills.id,
          billNo: bills.billNo,
          billDate: bills.billDate,
          billType: bills.billType,
          partyBillNo: bills.partyBillNo,
          partyName: parties.name,
          processName: processes.name,
          grossAmount: bills.grossAmount,
          netAmount: bills.netAmount,
          paidAmount: bills.paidAmount,
          status: bills.status,
        })
        .from(bills)
        .leftJoin(parties, eq(bills.partyId, parties.id))
        .leftJoin(processes, eq(bills.processId, processes.id))
        .where(eq(bills.orderId, orderId))
        .orderBy(desc(bills.billDate)),
      db.select().from(billItems),
      db
        .select({
          id: debitNotes.id,
          debitNo: debitNotes.debitNo,
          debitDate: debitNotes.debitDate,
          billId: debitNotes.billId,
          partyName: parties.name,
          processName: processes.name,
          totalAmount: debitNotes.totalAmount,
        })
        .from(debitNotes)
        .leftJoin(parties, eq(debitNotes.partyId, parties.id))
        .leftJoin(processes, eq(debitNotes.processId, processes.id))
        .where(eq(debitNotes.orderId, orderId))
        .orderBy(desc(debitNotes.debitDate)),
      db
        .select()
        .from(shipmentSchedules)
        .where(eq(shipmentSchedules.orderId, orderId))
        .orderBy(asc(shipmentSchedules.plannedShipDate)),
      db
        .select({
          id: shipments.id,
          dispatchNo: shipments.dispatchNo,
          dispatchDate: shipments.dispatchDate,
          totalCartons: shipments.totalCartons,
          totalPcs: shipments.totalPcs,
          lrNo: shipments.lrNo,
          status: shipments.status,
        })
        .from(shipments)
        .where(eq(shipments.orderId, orderId))
        .orderBy(desc(shipments.dispatchDate)),
      db
        .select()
        .from(orderTaTasks)
        .where(eq(orderTaTasks.orderId, orderId))
        .orderBy(asc(orderTaTasks.seqNo)),
    ]);

    // Cross-reference helper maps
    const reqById = new Map(allReqs.map((r) => [r.id, r.reqNo]));
    const poById = new Map(pos.map((p) => [p.id, p.poNo]));
    const dcById = new Map(dcs.map((d) => [d.id, d.dcNo]));
    const progById = new Map(yfPrograms.map((p) => [p.id, p.programNo]));
    const billById = new Map(orderBills.map((b) => [b.id, b.billNo]));
    const jobById = new Map(jobOrders.map((j) => [j.id, j.jobNo]));

    const dcKgsMap = new Map<number, number>();
    for (const di of dcItems) {
      dcKgsMap.set(di.dcId, (dcKgsMap.get(di.dcId) ?? 0) + Number(di.netWeightKgs || 0));
    }

    const progKgsMap = new Map<number, number>();
    for (const pi of progItems) {
      progKgsMap.set(pi.programId, (progKgsMap.get(pi.programId) ?? 0) + Number(pi.progKgs || 0));
    }

    const issueQtyMap = new Map<number, number>();
    for (const ii of issueLines) {
      issueQtyMap.set(ii.issueId, (issueQtyMap.get(ii.issueId) ?? 0) + Number(ii.qty || 0));
    }

    const cutQtyByEntry = new Map<number, number>();
    for (const c of cutPcs) {
      cutQtyByEntry.set(c.cuttingEntryId, (cutQtyByEntry.get(c.cuttingEntryId) ?? 0) + c.cutQty);
    }

    const jobQtyMap = new Map<number, number>();
    for (const ji of jobOrderItems) {
      jobQtyMap.set(ji.jobOrderId, (jobQtyMap.get(ji.jobOrderId) ?? 0) + ji.qtyPcs);
    }

    const movQtyMap = new Map<number, { good: number; mistake: number }>();
    for (const mi of movementItems) {
      const curr = movQtyMap.get(mi.movementId) ?? { good: 0, mistake: 0 };
      curr.good += mi.goodQty;
      curr.mistake += mi.mistakeQty;
      movQtyMap.set(mi.movementId, curr);
    }

    const enrichedPrograms = yfPrograms.map((p) => {
      const linkedDcs = dcs
        .filter((d) => d.programId === p.id || d.toProgramId === p.id)
        .map((d) => ({ id: d.id, dcNo: d.dcNo, direction: d.direction }));
      const linkedClosures = closures
        .filter((c) => c.programId === p.id)
        .map((c) => ({ id: c.id, closureNo: c.closureNo, lossPct: c.lossPct }));
      return {
        ...p,
        plannedKgs: progKgsMap.get(p.id) ?? 0,
        linkedDcs,
        linkedClosures,
      };
    });

    const enrichedDcs = dcs.map((d) => ({
      ...d,
      totalKgs: dcKgsMap.get(d.id) ?? 0,
      programNo: d.programId ? progById.get(d.programId) ?? null : null,
      toProgramNo: d.toProgramId ? progById.get(d.toProgramId) ?? null : null,
    }));

    const enrichedPos = pos.map((p) => ({
      ...p,
      reqNo: p.requisitionId ? reqById.get(p.requisitionId) ?? null : null,
      linkedGrns: grns.filter((g) => g.poId === p.id).map((g) => g.grnNo),
    }));

    const enrichedGrns = grns.map((g) => ({
      ...g,
      poNo: g.poId ? poById.get(g.poId) ?? null : null,
      dcNo: g.dcId ? dcById.get(g.dcId) ?? null : null,
    }));

    const enrichedBills = orderBills.map((b) => {
      const items = allBillItems.filter((bi) => bi.billId === b.id);
      const refDcs = [...new Set(items.map((i) => i.refDcNo).filter(Boolean))] as string[];
      const refJobs = [
        ...new Set(items.map((i) => (i.jobOrderId ? jobById.get(i.jobOrderId) : null)).filter(Boolean)),
      ] as string[];
      const linkedDebits = orderDebits
        .filter((dn) => dn.billId === b.id)
        .map((dn) => dn.debitNo);
      return {
        ...b,
        refDcs,
        refJobs,
        linkedDebits,
      };
    });

    const enrichedDebits = orderDebits.map((dn) => ({
      ...dn,
      billNo: dn.billId ? billById.get(dn.billId) ?? null : null,
    }));

    const wipByProcessId = new Map<number, number>();
    for (const w of wipRows) {
      if (w.processId && !w.isRejected) {
        wipByProcessId.set(w.processId, (wipByProcessId.get(w.processId) ?? 0) + w.balancePcs);
      }
    }

    const enrichedProcesses = cmtSequence.map((seq) => {
      const linkedJobs = jobOrders
        .filter((j) => j.processId === seq.processId)
        .map((j) => ({
          id: j.id,
          jobNo: j.jobNo,
          partyName: j.partyName,
          qtyPcs: jobQtyMap.get(j.id) ?? 0,
          status: j.status,
        }));
      const wipPcs = wipByProcessId.get(seq.processId) ?? 0;
      const status =
        wipPcs > 0
          ? "IN_PROGRESS"
          : linkedJobs.some((j) => j.status === "CLOSED" || j.status === "COMPLETED")
            ? "COMPLETED"
            : linkedJobs.length > 0
              ? linkedJobs[0].status
              : "PLANNED";
      return {
        ...seq,
        wipPcs,
        linkedJobs,
        status,
      };
    });

    const totalCutPcs = cutPcs.reduce((s, c) => s + c.cutQty, 0);
    const totalShippedPcs = orderShipments.reduce((s, sh) => s + sh.totalPcs, 0);

    const spendBills = orderBills.filter((b) => b.billType !== "SALES_INVOICE");
    const salesInvoices = orderBills.filter((b) => b.billType === "SALES_INVOICE");
    const totalBilledSpend = spendBills.reduce((s, b) => s + Number(b.netAmount || 0), 0);
    const totalPaidSpend = spendBills.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
    const totalDebitRecoveries = orderDebits.reduce((s, d) => s + Number(d.totalAmount || 0), 0);
    const totalSalesInvoiced = salesInvoices.reduce((s, b) => s + Number(b.netAmount || 0), 0);

    const budget = budgetRow[0] ?? null;

    return NextResponse.json({
      order: {
        ...order,
        totalBudgetCost: Number(budget?.totalBudgetCost || 0),
        totalSalesValue: Number(budget?.totalSalesValue || 0),
        estimatedProfit: Number(budget?.estimatedProfit || 0),
      },
      stockBalances,
      stockTxns,
      pos: enrichedPos,
      grns: enrichedGrns,
      dcs: enrichedDcs,
      yfPrograms: enrichedPrograms,
      closures,
      issues: issues.map((i) => ({ ...i, totalQty: issueQtyMap.get(i.id) ?? 0 })),
      processSequence: enrichedProcesses,
      cuttings: cuttings.map((c) => ({ ...c, totalCutPcs: cutQtyByEntry.get(c.id) ?? 0 })),
      jobOrders: jobOrders.map((j) => ({ ...j, qtyPcs: jobQtyMap.get(j.id) ?? 0 })),
      pieceMovements: movements.map((m) => ({
        ...m,
        goodQty: movQtyMap.get(m.id)?.good ?? 0,
        mistakeQty: movQtyMap.get(m.id)?.mistake ?? 0,
      })),
      wipRows,
      qcRows,
      bills: enrichedBills,
      debitNotes: enrichedDebits,
      schedules,
      shipments: orderShipments,
      taTasks,
      totals: {
        totalCutPcs,
        totalShippedPcs,
        totalBilledSpend,
        totalPaidSpend,
        totalDebitRecoveries,
        netActualSpend: totalBilledSpend - totalDebitRecoveries,
        totalSalesInvoiced,
        poCount: pos.length,
        dcCount: dcs.length,
        issueCount: issues.length,
        programCount: yfPrograms.length,
        closedProgramCount: yfPrograms.filter((p) => p.status === "CLOSED").length,
        taCompleted: taTasks.filter((t) => t.status === "COMPLETED").length,
        taDelayed: taTasks.filter((t) => t.status === "DELAYED").length,
        taTotal: taTasks.length,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
