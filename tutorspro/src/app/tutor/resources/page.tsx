"use client";

import React, { useState } from "react";
import { MotionRise } from "@/components/ScrollRiseProvider";
import { toast } from "react-hot-toast";
import {
  FolderOpenIcon,
  DocumentTextIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";

interface ResourceFile {
  id: string;
  title: string;
  subject: string;
  type: "PDF" | "Worksheet" | "Slides";
}

export default function TutorResources() {
  const [resources, setResources] = useState<ResourceFile[]>([
    { id: "res-1", title: "WAEC Mathematics Algebra Revision Pack", subject: "Mathematics", type: "PDF" },
    { id: "res-2", title: "Quadratic Equations Practice Worksheet", subject: "Mathematics", type: "Worksheet" },
  ]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Mathematics");
  const [type, setType] = useState<"PDF" | "Worksheet" | "Slides">("PDF");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setResources((prev) => [{ id: `res-${Date.now()}`, title: title.trim(), subject, type }, ...prev]);
    setTitle("");
    toast.success("Resource added to library");
  };

  return (
    <MotionRise>
      <div className="mb-8 mt-2">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Teaching Resources</h1>
        <p className="text-sm text-gray-500 mt-1">
          Organize worksheets, PDF textbooks, and slide decks for live classroom annotation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {resources.map((file) => (
            <div
              key={file.id}
              className="p-5 rounded-[1.5rem] bg-white border border-gray-100 shadow-sm flex items-center justify-between"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <DocumentTextIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">{file.title}</h3>
                  <p className="text-xs text-gray-500">{file.subject}</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold uppercase">
                {file.type}
              </span>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAdd}
          className="lg:col-span-3 bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <FolderOpenIcon className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-gray-900">Add Resource</h2>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic Chemistry Notes"
              className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-900"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as "PDF" | "Worksheet" | "Slides")}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 bg-white"
              >
                <option value="PDF">PDF</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Slides">Slides</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" /> Add to Library
          </button>
        </form>
      </div>
    </MotionRise>
  );
}
