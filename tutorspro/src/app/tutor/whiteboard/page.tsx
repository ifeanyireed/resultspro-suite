"use client";

import React, { useRef, useState, useEffect } from "react";
import Link from "next/link";
import {
  IconPencil as Pencil,
  IconEraser as Eraser,
  IconTrash as Trash2,
  IconDownload as Download,
  IconArrowLeft as ArrowLeft,
} from "@tabler/icons-react";
import { MotionRise } from "@/components/ScrollRiseProvider";

export default function TutorWhiteboard() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#0D1060");
  const [eraser, setEraser] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = eraser ? "#ffffff" : color;
    ctx.lineWidth = eraser ? 18 : 3;
    ctx.lineCap = "round";
    setDrawing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => setDrawing(false);

  const clearBoard = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const downloadBoard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `tutorspro-whiteboard-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <MotionRise className="flex flex-col gap-4">
      <div className="bg-white rounded-[1.5rem] px-6 py-4 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/tutor/classroom"
            className="p-2 rounded-full bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-900"
            aria-label="Back to classroom"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-base font-bold text-gray-900">Collaborative Whiteboard</h1>
            <p className="text-xs text-gray-500">Draw equations, diagrams, and export as lesson notes</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["#0D1060", "#146ef5", "#dc2626", "#059669"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setEraser(false);
              }}
              className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                !eraser && color === c ? "border-gray-900 scale-110" : "border-white shadow"
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
            />
          ))}
          <button
            type="button"
            onClick={() => setEraser(false)}
            className={`p-2.5 rounded-xl border cursor-pointer ${
              !eraser ? "bg-blue-50 border-blue-200 text-blue-600" : "bg-gray-50 border-gray-200 text-gray-600"
            }`}
            aria-label="Pen"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setEraser(true)}
            className={`p-2.5 rounded-xl border cursor-pointer ${
              eraser ? "bg-blue-50 border-blue-200 text-blue-600" : "bg-gray-50 border-gray-200 text-gray-600"
            }`}
            aria-label="Eraser"
          >
            <Eraser className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={clearBoard}
            className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-600 hover:text-red-600 cursor-pointer"
            aria-label="Clear board"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={downloadBoard}
            className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export PNG
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[1.5rem] border border-gray-100 shadow-sm overflow-hidden h-[560px]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-full touch-none cursor-crosshair"
        />
      </div>
    </MotionRise>
  );
}
