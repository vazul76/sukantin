"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { PhoneModal } from "@/components/ui";
import { rupiah } from "@/lib/format";

type AddTarget = {
  id: number;
  name: string;
  price: number;
};

export function AddToCartSheet({
  open,
  item,
  canteenName,
  quickNotes,
  onClose,
  onAdd,
}: {
  open: boolean;
  item: AddTarget | null;
  canteenName: string;
  quickNotes: string[];
  onClose: () => void;
  onAdd: (qty: number, note: string) => void;
}) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");

  useEffect(() => {
    if (open) {
      setQty(1);
      setNote("");
      setNoteDraft("");
      setNoteOpen(false);
    }
  }, [open]);

  if (!open || !item) return null;

  const finish = () => {
    onAdd(qty, note);
    onClose();
  };

  const saveNote = () => {
    setNote(noteDraft.trim());
    setNoteOpen(false);
  };

  return (
    <>
      <PhoneModal open={open} onClose={onClose} align="bottom" showClose={false}>
        <div className="pb-1">
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[#e8d6c7]" />
          <h2 className="text-[18px] font-extrabold tracking-[-0.2px]">Tambah ke keranjang</h2>
          <p className="mt-1 truncate text-[14px] font-bold">{item.name}</p>
          <p className="text-[11.5px] text-muted">
            {canteenName} · {rupiah(item.price)}
          </p>

          <div className="my-3 h-px bg-line" />

          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold">Jumlah</span>
            <div className="flex h-11 items-center rounded-full bg-[#f8e9dd] px-1">
              <button
                type="button"
                aria-label="Kurangi jumlah"
                disabled={qty <= 1}
                onClick={() => setQty((value) => Math.max(1, value - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition active:scale-90 disabled:opacity-40"
              >
                <Minus size={16} strokeWidth={2.4} />
              </button>
              <span className="w-6 text-center text-[13px] font-bold">{qty}</span>
              <button
                type="button"
                aria-label="Tambah jumlah"
                disabled={qty >= 99}
                onClick={() => setQty((value) => Math.min(99, value + 1))}
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition active:scale-90 disabled:opacity-40"
              >
                <Plus size={16} strokeWidth={2.4} />
              </button>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold">Catatan (opsional)</span>
              <button
                type="button"
                onClick={() => {
                  setNoteDraft(note);
                  setNoteOpen(true);
                }}
                className="text-[11px] font-semibold text-primary"
              >
                Tulis catatan
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setNoteDraft(note);
                setNoteOpen(true);
              }}
              className="mt-2 flex min-h-[44px] w-full items-center rounded-[10px] border border-[#eadbd0] bg-[#fff6ef] px-3 text-left text-[13px] text-muted"
            >
              {note || "Tanpa catatan"}
            </button>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {quickNotes.map((quickNote) => (
                <button
                  key={quickNote}
                  type="button"
                  onClick={() => setNote(quickNote)}
                  className={`h-[34px] rounded-[12px] border px-3 text-[11px] font-bold transition ${
                    note === quickNote
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-[#eadbd0] bg-white text-ink"
                  }`}
                >
                  {quickNote}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex gap-2.5">
            <button type="button" onClick={onClose} className="btn-outline flex-[0.7]">
              Batal
            </button>
            <button type="button" onClick={finish} className="btn-primary flex-[1.5]">
              Tambah Keranjang
            </button>
          </div>
        </div>
      </PhoneModal>

      <PhoneModal open={noteOpen} onClose={() => setNoteOpen(false)} align="bottom" showClose={false}>
        <div className="pb-1">
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[#e8d6c7]" />
          <h2 className="text-[21px] font-extrabold">Catatan pesanan</h2>
          <p className="mt-1 text-[13px] text-muted">
            {item.name} · {canteenName}
          </p>
          <p className="mt-4 text-[15px] font-bold">Catatan untuk kantin</p>
          <textarea
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            maxLength={120}
            rows={3}
            placeholder="Tulis catatan tambahan (opsional)"
            className="input mt-2 resize-none"
          />
          <div className="mt-1 text-right text-[11px] text-muted">
            Opsional · Maks. 120 karakter ({noteDraft.length}/120)
          </div>
          <div className="mt-4 flex gap-2.5">
            <button type="button" onClick={() => setNoteOpen(false)} className="btn-outline flex-1">
              Batal
            </button>
            <button type="button" onClick={saveNote} className="btn-primary flex-1">
              Simpan
            </button>
          </div>
        </div>
      </PhoneModal>
    </>
  );
}