"use client";

import { useState, useMemo } from "react";
import { useKitabList, useDeleteKitab, useUpdateKitab } from "@/hooks/use-kitab";
import { DataTable, type Column } from "@/components/shared/data-table";
import { DeleteModal } from "@/components/shared/delete-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Eye, FileEdit, Pencil, Trash2, X } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";
import type { Kitab } from "@/types/kitab";

export default function KitabListPage() {
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [sortBy, setSortBy] = useState<string | undefined>();
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const params: Record<string, string | number | undefined> = {};
  if (search) params.search = search;
  if (sortBy) params.sort = sortBy;
  if (sortOrder) params.order = sortOrder;

  const { data, isLoading, isError, error, refetch } = useKitabList(params);
  const items = useMemo(() => (data ?? []) as Kitab[], [data]);

  const deleteMutation = useDeleteKitab();
  const updateMutation = useUpdateKitab();

  const allIds = useMemo(() => items.map((item) => item._id), [items]);
  const isAllSelected =
    allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));

  function toggleSelectAll() {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allIds);
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSort(key: string) {
    if (sortBy === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(key);
      setSortOrder("asc");
    }
  }

  function handleDelete() {
    if (!deleteId) return;
    deleteMutation.mutate(deleteId, {
      onSuccess: () => {
        toast.success("Kitab deleted");
        setSelectedIds((prev) => prev.filter((id) => id !== deleteId));
        setDeleteId(null);
      },
      onError: () => toast.error("Failed to delete kitab"),
    });
  }

  async function handleBulkStatusChange(status: "published" | "draft") {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) =>
          updateMutation.mutateAsync({ id, data: { status } })
        )
      );
      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(`${succeeded} kitab(s) marked as ${status}`);
      }
      if (failed > 0) {
        toast.error(`${failed} kitab(s) failed to update`);
      }
      setSelectedIds([]);
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => deleteMutation.mutateAsync(id))
      );
      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.length - succeeded;
      if (succeeded > 0) {
        toast.success(`${succeeded} kitab(s) deleted`);
      }
      if (failed > 0) {
        toast.error(`${failed} kitab(s) failed to delete`);
      }
      setSelectedIds([]);
      setBulkDeleteOpen(false);
    } finally {
      setBulkLoading(false);
    }
  }

  const columns: Column<Kitab>[] = [
    {
      key: "select",
      header: (
        <input
          type="checkbox"
          aria-label="Select all kitabs"
          checked={isAllSelected}
          onChange={toggleSelectAll}
          className="size-4 rounded border-gray-300 accent-primary cursor-pointer"
        />
      ),
      className: "w-10",
      render: (item) => (
        <input
          type="checkbox"
          aria-label={`Select ${item.title}`}
          checked={selectedIds.includes(item._id)}
          onChange={() => toggleSelectOne(item._id)}
          className="size-4 rounded border-gray-300 accent-primary cursor-pointer"
        />
      ),
    },
    { key: "title", header: "Title", sortable: true },
    { key: "author", header: "Author", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        <Badge variant={item.status === "published" ? "default" : "secondary"}>
          {item.status}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      render: (item) => formatDate(item.createdAt),
    },
    {
      key: "actions",
      header: "Actions",
      render: (item) => (
        <div className="flex items-center gap-1">
          <Link
            href={`/admin/kitab/${item._id}`}
            className="inline-flex items-center justify-center size-8 rounded-md "
          >
            <Eye className="size-4" />
          </Link>
          <Link
            href={`/admin/kitab/${item._id}/edit`}
            className="inline-flex items-center justify-center size-8 rounded-md "
          >
            <Pencil className="size-4" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive"
            onClick={() => setDeleteId(item._id)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Kitab (Books)</h1>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span>{selectedIds.length} selected</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setSelectedIds([])}
              disabled={bulkLoading}
            >
              <X className="size-3.5 mr-1" />
              Clear
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="default"
              disabled={bulkLoading}
              onClick={() => handleBulkStatusChange("published")}
            >
              <CheckCircle2 className="size-4 mr-1.5" />
              Set Published
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={bulkLoading}
              onClick={() => handleBulkStatusChange("draft")}
            >
              <FileEdit className="size-4 mr-1.5" />
              Set Draft
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={bulkLoading}
              onClick={() => setBulkDeleteOpen(true)}
            >
              <Trash2 className="size-4 mr-1.5" />
              Delete Selected ({selectedIds.length})
            </Button>
          </div>
        </div>
      )}

      <DataTable<Kitab>
        columns={columns}
        data={items}
        isLoading={isLoading}
        isError={isError}
        error={error as Error | null}
        onRetry={() => refetch()}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search kitab..."
        createHref="/admin/kitab/create"
        createLabel="Add Kitab"
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        emptyMessage="No kitab found"
        emptyDescription="Create your first kitab to get started."
      />
      <DeleteModal
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
      <DeleteModal
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        onConfirm={handleBulkDelete}
        title={`Delete ${selectedIds.length} selected kitab(s)?`}
        description="This action cannot be undone. All selected kitabs will be permanently deleted."
        isLoading={bulkLoading}
      />
    </div>
  );
}
