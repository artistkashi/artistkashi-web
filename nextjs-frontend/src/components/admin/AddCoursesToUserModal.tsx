"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, GraduationCap, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { unwrap, unwrapPaginated } from "@/api/client-service";
import {
  adminBatchDirectEnrollUser,
  listCourses,
  type CourseListRead,
} from "@/api/openapi-client";
import { getErrorMessage } from "@/lib/error-handler";
import { cn, displayPrice } from "@/lib/utils";

interface AddCoursesToUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  enrolledCourseIds: string[];
  onEnrolled: () => void;
}

const inputClass = cn(
  "w-full bg-dark/40 border px-4 py-3 text-sm text-text-main",
  "focus:outline-none focus:bg-dark/60 transition-all duration-300",
  "placeholder:text-text-muted/30 rounded-sm border-border/60 focus:border-gold/50"
);

function formatSplitPreview(total: number, count: number): string[] {
  if (count <= 0 || Number.isNaN(total)) return [];
  const totalCents = Math.round(total * 100);
  const baseCents = Math.floor(totalCents / count);
  const remainder = totalCents - baseCents * count;
  return Array.from({ length: count }, (_, i) => {
    const cents = baseCents + (i === count - 1 ? remainder : 0);
    return (cents / 100).toFixed(2);
  });
}

export function AddCoursesToUserModal({
  isOpen,
  onClose,
  userId,
  userName,
  enrolledCourseIds,
  onEnrolled,
}: AddCoursesToUserModalProps) {
  const [search, setSearch] = useState("");
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setSelectedCourseIds([]);
      setAmount("");
      setNote("");
    }
  }, [isOpen]);

  const { data: coursesData, isLoading: coursesLoading } = useQuery({
    queryKey: ["admin-courses-for-enroll"],
    queryFn: () =>
      unwrapPaginated(
        listCourses({
          query: {
            page: 1,
            page_size: 100,
          },
        })
      ),
    enabled: isOpen,
  });

  const availableCourses = useMemo(() => {
    const enrolled = new Set(enrolledCourseIds);
    const q = search.trim().toLowerCase();
    return (coursesData?.data ?? []).filter((course: CourseListRead) => {
      if (enrolled.has(course.id)) return false;
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        (course.slug ?? "").toLowerCase().includes(q)
      );
    });
  }, [coursesData, enrolledCourseIds, search]);

  const selectedCourses = useMemo(() => {
    const byId = new Map(
      (coursesData?.data ?? []).map((c: CourseListRead) => [c.id, c])
    );
    return selectedCourseIds
      .map((id) => byId.get(id))
      .filter((c): c is CourseListRead => !!c);
  }, [coursesData, selectedCourseIds]);

  const amountNumber = Number(amount);
  const amountValid =
    amount !== "" && !Number.isNaN(amountNumber) && amountNumber > 0;
  const splitAmounts = amountValid
    ? formatSplitPreview(amountNumber, selectedCourses.length)
    : [];
  const splitDisplay =
    selectedCourses.length > 0 && amountValid
      ? splitAmounts.length === 1
        ? `₹${splitAmounts[0]} for this course`
        : `₹${splitAmounts[0]} per course` +
          (new Set(splitAmounts).size > 1
            ? ` (last course ₹${splitAmounts[splitAmounts.length - 1]} for exact total)`
            : "")
      : null;

  const enrollMutation = useMutation({
    mutationFn: () =>
      unwrap(
        adminBatchDirectEnrollUser({
          path: { user_id: userId },
          body: {
            course_ids: selectedCourseIds,
            total_amount_paid: amountNumber,
            ...(note.trim() ? { note: note.trim() } : {}),
          },
        })
      ),
    onSuccess: (data) => {
      const count = data?.courses_enrolled ?? selectedCourseIds.length;
      toast.success(
        `${userName} enrolled in ${count} course${count === 1 ? "" : "s"}`
      );
      onEnrolled();
      onClose();
    },
    onError: (err) => {
      toast.error(getErrorMessage(err));
    },
  });

  const toggleCourse = (courseId: string) => {
    setSelectedCourseIds((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCourseIds.length === 0) {
      toast.error("Select at least one course");
      return;
    }
    if (!amountValid) {
      toast.error("Enter a valid total amount paid");
      return;
    }
    enrollMutation.mutate();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          key="add-courses-wrapper"
          className="fixed inset-0 z-60 flex items-center justify-center p-4"
        >
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-dark/85 backdrop-blur-md"
          />

          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative w-full max-w-2xl bg-muted-light border border-border shadow-2xl shadow-black/60 overflow-hidden"
          >
            <div className="h-px bg-linear-to-r from-transparent via-gold/50 to-transparent" />

            <div className="px-6 py-5 border-b border-border flex items-center justify-between bg-dark/30">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-gold/10 border border-gold/20 flex items-center justify-center text-gold shrink-0">
                  <GraduationCap size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-[0.15em] text-text-main uppercase">
                    Add to Courses
                  </h3>
                  <p className="text-2xs text-gold/50 font-mono tracking-[0.2em] uppercase mt-0.5">
                    Direct enrollment — combo price split equally
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center text-text-muted hover:text-gold hover:bg-white/5 transition-all rounded-full"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-label font-mono tracking-widest uppercase text-text-muted block">
                  Student
                </label>
                <div className="px-4 py-3 text-sm text-text-main border border-border/40 bg-dark/20 rounded-sm">
                  {userName}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-label font-mono tracking-widest uppercase text-text-muted block">
                  Courses{" "}
                  <span className="text-gold" aria-hidden="true">
                    *
                  </span>
                </label>
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted/50"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search courses..."
                    className={cn(inputClass, "pl-9")}
                  />
                </div>
                <div className="border border-border/60 bg-dark/20 max-h-64 overflow-y-auto rounded-sm">
                  {coursesLoading ? (
                    <div className="px-4 py-6 text-xs text-text-muted font-mono text-center">
                      Loading courses...
                    </div>
                  ) : availableCourses.length === 0 ? (
                    <div className="px-4 py-6 text-xs text-text-muted font-mono text-center">
                      {search.trim()
                        ? "No matching courses found"
                        : "No available courses to enroll"}
                    </div>
                  ) : (
                    availableCourses.map((course) => {
                      const selected = selectedCourseIds.includes(course.id);
                      return (
                        <label
                          key={course.id}
                          className={cn(
                            "flex items-start gap-3 px-4 py-3 border-b border-border/30 last:border-b-0 cursor-pointer transition-colors",
                            selected ? "bg-gold/5" : "hover:bg-white/[0.02]"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleCourse(course.id)}
                            className="mt-1 accent-[#c9a84c]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-text-main truncate">
                              {course.title}
                            </div>
                            <div className="text-2xs text-text-muted font-mono truncate">
                              {course.slug}
                              {course.price != null
                                ? ` · ${displayPrice(course.price)}`
                                : ""}
                            </div>
                          </div>
                          {selected && (
                            <BookOpen size={14} className="text-gold/70 shrink-0 mt-0.5" />
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
                <div className="text-2xs text-text-muted font-mono tracking-widest uppercase">
                  {selectedCourseIds.length} course
                  {selectedCourseIds.length === 1 ? "" : "s"} selected
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-label font-mono tracking-widest uppercase text-text-muted block">
                  Total Amount Paid (₹){" "}
                  <span className="text-gold" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 3000"
                  className={inputClass}
                />
                {splitDisplay && (
                  <p className="text-xs text-gold/80 font-mono">
                    {splitDisplay}
                  </p>
                )}
                {selectedCourses.length > 1 && amountValid && (
                  <div className="border border-border/40 bg-dark/20 rounded-sm p-3 space-y-1">
                    {selectedCourses.map((course, i) => (
                      <div
                        key={course.id}
                        className="flex items-center justify-between gap-3 text-xs font-mono"
                      >
                        <span className="text-text-muted truncate">{course.title}</span>
                        <span className="text-text-main shrink-0">
                          ₹{splitAmounts[i]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-label font-mono tracking-widest uppercase text-text-muted block">
                  Note{" "}
                  <span className="text-text-muted/40 normal-case text-2xs tracking-normal font-sans">
                    (optional)
                  </span>
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Combo offer - 3 courses"
                  rows={2}
                  className={cn(inputClass, "resize-none")}
                />
              </div>

              <div className="flex items-center justify-end gap-5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="text-2xs font-mono tracking-[0.3em] uppercase text-text-muted hover:text-text-main transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={enrollMutation.isPending}
                  className={cn(
                    "inline-flex items-center justify-center gap-2 px-7 py-2.5",
                    "bg-text-main text-dark text-2xs font-semibold tracking-[0.08em] uppercase",
                    "transition-all duration-300 hover:bg-gold hover:text-dark",
                    "disabled:opacity-40 disabled:cursor-not-allowed"
                  )}
                >
                  {enrollMutation.isPending ? (
                    <div className="luxury-loader scale-50 -mx-4 -my-2" />
                  ) : (
                    `Enroll in ${selectedCourseIds.length || ""} Course${
                      selectedCourseIds.length === 1 ? "" : "s"
                    }`.trim()
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
