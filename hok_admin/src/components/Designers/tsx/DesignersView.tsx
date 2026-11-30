import React, { useState, useEffect } from "react";
import Designers from "./Designers";
import DesignerEdit from "./DesignerEdit";
import { Designer } from "../types/designer.types";
import * as designerApi from "../../../services/designerApi";

const emptyDesigner: Designer = {
  id: "",
  name: "",
  bio: "",
  slug: "",
  type: "Indie Designer",
  joinedAt: new Date().toISOString().split("T")[0],
  isNewToHOK: true,
  isFeatured: false,
  featuredOrder: null,
  livePieces: 0,
  totalPieces: 0,
  status: "Active",
};

interface DesignersViewProps {
  products?: any[];
  orders?: any[];
  offers?: any[];
  enquiries?: any[];
  onEditingChange?: (isEditing: boolean) => void;
  setView?: (view: string) => void;
}

const DesignersView: React.FC<DesignersViewProps> = ({
  products = [],
  orders = [],
  offers = [],
  enquiries = [],
  onEditingChange,
  setView,
}) => {
  const [designers, setDesigners] = useState<Designer[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchDesigners = async () => {
    setLoading(true);
    try {
      const data = await designerApi.getDesigners();
      if (Array.isArray(data)) {
        // Filter out blank/corrupted designers that have no name
        const validDesigners = data.filter(
          (d) => d && d.name && d.name.trim() !== "" && d.name !== "undefined",
        );
        setDesigners(validDesigners);
      } else {
        setDesigners([]);
      }
    } catch (err) {
      console.warn("Backend designer API offline or empty:", err);
      setDesigners([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDesigners();
  }, []);

  const selectedDesigner = designers.find((d) => d.id === selectedId) ?? null;

  const handleBack = () => {
    setSelectedId(null);
    setIsCreating(false);
  };

  const designerToEdit =
    selectedDesigner ?? (isCreating ? emptyDesigner : null);
  const isEditing = !!designerToEdit;

  useEffect(() => {
    onEditingChange?.(isEditing);
  }, [isEditing, onEditingChange]);

  const handleSaveProfile = async (updated: Designer) => {
    try {
      if (isCreating || !updated.id) {
        const saved = await designerApi.createDesigner(updated);
        setDesigners((prev) => [
          saved,
          ...prev.filter((d) => d.id !== saved.id),
        ]);
        setSelectedId(saved.id);
        setIsCreating(false);
      } else {
        const saved = await designerApi.updateDesigner(updated.id, updated);
        setDesigners((prev) =>
          prev.map((d) => (d.id === saved.id ? saved : d)),
        );
        setSelectedId(saved.id);
      }
    } catch (err) {
      console.error("Failed to save designer via API:", err);
      const fallbackId = updated.id || `DES-${Date.now()}`;
      const withId: Designer = { ...updated, id: fallbackId };
      if (isCreating) {
        setDesigners((prev) => [withId, ...prev]);
        setSelectedId(fallbackId);
        setIsCreating(false);
      } else {
        setDesigners((prev) =>
          prev.map((d) => (d.id === updated.id ? withId : d)),
        );
      }
    }
  };

  const handleMergeProfile = async (targetDesignerId: string) => {
    if (!designerToEdit || !designerToEdit.id) return;
    try {
      await designerApi.deleteDesigner(designerToEdit.id);
    } catch (err) {
      console.error("Failed to delete merged designer via API:", err);
    }
    setDesigners((prev) => prev.filter((d) => d.id !== designerToEdit.id));
    handleBack();
  };

  const handleDeleteProfile = async () => {
    if (!designerToEdit || !designerToEdit.id) return;
    try {
      await designerApi.deleteDesigner(designerToEdit.id);
    } catch (err) {
      console.error("Failed to delete designer via API:", err);
    }
    setDesigners((prev) => prev.filter((d) => d.id !== designerToEdit.id));
    handleBack();
  };

  const handleToggleFeatured = async (id: string, isFeatured: boolean) => {
    const designer = designers.find((d) => d.id === id);
    if (!designer) return;
    const updated = {
      ...designer,
      isFeatured,
      featuredOrder: isFeatured
        ? designers.filter((d) => d.isFeatured).length + 1
        : null,
    };
    try {
      await designerApi.updateDesigner(id, updated);
      setDesigners((prev) => prev.map((d) => (d.id === id ? updated : d)));
    } catch (err) {
      console.error(err);
      setDesigners((prev) => prev.map((d) => (d.id === id ? updated : d)));
    }
  };

  if (designerToEdit) {
    return (
      <DesignerEdit
        designer={designerToEdit}
        onBack={handleBack}
        allDesigners={designers}
        onSaveProfile={handleSaveProfile}
        onMergeProfile={handleMergeProfile}
        onDeleteProfile={handleDeleteProfile}
        products={products}
        orders={orders}
        offers={offers}
        enquiries={enquiries}
        onOpenLister={(lId) => setView?.(`lister_detail:${lId}`)}
        onOpenCustomer={() => setView?.("customers")}
      />
    );
  }

  return (
    <Designers
      designers={designers}
      onEditDesigner={(id) => setSelectedId(id)}
      onAddDesigner={() => setIsCreating(true)}
      onReorderFeatured={designerApi.reorderFeaturedDesigners}
      onUpdateType={designerApi.updateDesignerType}
      onToggleFeatured={handleToggleFeatured}
    />
  );
};

export default DesignersView;
