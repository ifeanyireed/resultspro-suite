'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import api, { coursesApi, getTenantSlug } from '@/lib/api';
import { getMediaUsage, formatBytes } from '@/lib/media';
import { 
  CheckCircleIcon,
  CogIcon,
  SparklesIcon,
  BuildingOfficeIcon,
  PhotoIcon,
  BanknotesIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  ClockIcon
} from '@heroicons/react/24/outline';
import { MotionRise } from '@/components/ScrollRiseProvider';

export default function SettingsPage() {
  const [tenantId, setTenantId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [coursesSettings, setCoursesSettings] = useState({
    enable_mentor_payouts: true,
    payout_model: 'BASE_PLUS_SLA',
    payout_config_json: '{}',
    mentor_terminology: 'Mentor',
    enable_upfront_discount: true,
    enable_installments: true,
    require_card_for_installments: false,
    upfront_discount_amount: 15000
  });

  const { data: cSettings } = useQuery({
    queryKey: ['courses_settings'],
    queryFn: async () => {
      const res = await coursesApi.get('/api/admin/settings');
      return res.data;
    }
  });

  const { data: mediaUsage } = useQuery({
    queryKey: ['courses_media_usage'],
    queryFn: getMediaUsage,
  });

  useEffect(() => {
    if (cSettings) {
      setCoursesSettings({
        enable_mentor_payouts: cSettings.enable_mentor_payouts,
        payout_model: cSettings.payout_model || 'BASE_PLUS_SLA',
        payout_config_json: cSettings.payout_config_json || '{}',
        mentor_terminology: cSettings.mentor_terminology || 'Mentor',
        enable_upfront_discount: cSettings.enable_upfront_discount !== undefined ? cSettings.enable_upfront_discount : true,
        enable_installments: cSettings.enable_installments !== undefined ? cSettings.enable_installments : true,
        require_card_for_installments: cSettings.require_card_for_installments !== undefined ? cSettings.require_card_for_installments : false,
        upfront_discount_amount: cSettings.upfront_discount_amount !== undefined ? cSettings.upfront_discount_amount : 15000
      });
    }
  }, [cSettings]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const darkFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingDarkLogo, setUploadingDarkLogo] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingPreview, setUploadingPreview] = useState(false);
  const previewFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLearner, setUploadingLearner] = useState(false);
  const learnerFileInputRef = useRef<HTMLInputElement>(null);
  const heroFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSlideshow, setUploadingSlideshow] = useState(false);
  const slideshowFileInputRef = useRef<HTMLInputElement>(null);
  const [showDnsConfig, setShowDnsConfig] = useState(false);
  const [dnsCheckLoading, setDnsCheckLoading] = useState(false);
  const [dnsCheckResult, setDnsCheckResult] = useState<any>(null);

  const checkDnsPropagation = async (domainToCheck: string) => {
    const clean = (domainToCheck || '').trim().toLowerCase();
    if (!clean) {
      setDnsCheckResult(null);
      return;
    }
    setDnsCheckLoading(true);
    try {
      const res = await fetch(`/api/vercel/domain?domain=${encodeURIComponent(clean)}`, { cache: 'no-store' });
      const data = await res.json();
      setDnsCheckResult(data);
    } catch (err: any) {
      setDnsCheckResult({
        status: 'PENDING',
        propagated: false,
        message: err?.message || 'Unable to check DNS right now.',
      });
    } finally {
      setDnsCheckLoading(false);
    }
  };

  const [formData, setFormData] = useState({
    name: '',
    shortName: '',
    slug: '',
    adminEmail: '',
    password: '',
    address: '',
    contactPerson: '',
    phone: '',
    plan: 'Pro Tier - Active',
    customDomainEnabled: false,
    customDomain: '',
    primaryColor: '#146ef5',
    secondaryColor: '#0D1060',
    accentColor: '#C0272D',
    heroUrl: '',
    previewUrl: '',
    learnerUrl: '',
    slideshowImages: '',
    logoUrl: '',
    darkLogoUrl: '',
    flattenLogo: true,
  });

const { data: tenantData, isLoading } = useQuery({
    queryKey: ['tenant_settings'],
    queryFn: async () => {
      const slug = getTenantSlug();
      const res = await api.get(`/api/public/tenant/resolve?domain=${slug}`);
      return res.data?.tenant;
    }
  });

  useEffect(() => {
    if (tenantData) {
      const t = tenantData;
      setTenantId(t.id);
      setFormData(prev => ({
        ...prev,
        name: t.name || '',
        shortName: t.short_name || t.motto || '',
        slug: t.slug || '',
        adminEmail: t.contact_email || '',
        password: '',
        address: t.full_address || '',
        contactPerson: t.contact_person_name || '',
        phone: t.contact_phone || '',
        plan: t.subscription_tier ? `${t.subscription_tier} - Active` : 'Free - Active',
        customDomainEnabled: !!t.custom_domain,
        customDomain: t.custom_domain || '',
        primaryColor: t.primary_color || '#146ef5',
        secondaryColor: t.secondary_color || '#0D1060',
        accentColor: t.accent_color || '#C0272D',
        logoUrl: t.logo_url || '',
        heroUrl: t.hero_bg_url || '',
        previewUrl: t.preview_image_url || '',
        learnerUrl: t.learner_image_url || '',
        slideshowImages: t.slideshow_images || '',
        darkLogoUrl: t.dark_logo_url || '',
        flattenLogo: t.flatten_logo !== false,
      }));
      setLoading(false);
    } else if (!isLoading) {
      setLoading(false);
    }
  }, [tenantData, isLoading]);

  const handleDarkLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDarkLogo(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('folder', 'uploads/logos');
      const res = await api.post('/api/v1/upload', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data && res.data.url) {
        setFormData(prev => ({ ...prev, darkLogoUrl: res.data.url }));
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload dark logo.");
    } finally {
      setUploadingDarkLogo(false);
    }
  };

  const handleLearnerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLearner(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('folder', 'uploads/heroes');
      const res = await api.post('/api/v1/upload', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data && res.data.url) {
        setFormData(prev => ({ ...prev, learnerUrl: res.data.url }));
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload learner portal image.");
    } finally {
      setUploadingLearner(false);
    }
  };

  const handlePreviewUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPreview(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('folder', 'uploads/heroes');
      const res = await api.post('/api/v1/upload', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data && res.data.url) {
        setFormData(prev => ({ ...prev, previewUrl: res.data.url }));
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload preview image.");
    } finally {
      setUploadingPreview(false);
    }
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('folder', 'uploads/heroes');
      const res = await api.post('/api/v1/upload', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data && res.data.url) {
        setFormData(prev => ({ ...prev, heroUrl: res.data.url }));
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload hero image.");
    } finally {
      setUploadingHero(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('folder', 'uploads/logos');
      const res = await api.post('/api/v1/upload', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data && res.data.url) {
        setFormData(prev => ({ ...prev, logoUrl: res.data.url }));
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSlideshowUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingSlideshow(true);
    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const data = new FormData();
        data.append('file', file);
        data.append('folder', 'uploads/slideshows');
        const res = await api.post('/api/v1/upload', data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        if (res.data && res.data.url) {
          newUrls.push(res.data.url);
        }
      }
      
      if (newUrls.length > 0) {
        setFormData(prev => {
          const existing = prev.slideshowImages ? prev.slideshowImages.split(',').map(s => s.trim()).filter(Boolean) : [];
          return { ...prev, slideshowImages: [...existing, ...newUrls].join(', ') };
        });
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload one or more slideshow images.");
    } finally {
      setUploadingSlideshow(false);
      if (slideshowFileInputRef.current) {
         slideshowFileInputRef.current.value = '';
      }
    }
  };


  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    if (!tenantId) return;
    setSaving(true);
    try {
      const payload: any = {
        name: formData.name,
        short_name: formData.shortName,
        slug: formData.slug,
        contact_email: formData.adminEmail,
        full_address: formData.address,
        contact_person_name: formData.contactPerson,
        contact_phone: formData.phone,
        custom_domain: formData.customDomain || "",
        primary_color: formData.primaryColor,
        secondary_color: formData.secondaryColor,
        accent_color: formData.accentColor,
        logo_url: formData.logoUrl,
        hero_bg_url: formData.heroUrl,
        preview_image_url: formData.previewUrl,
        learner_image_url: formData.learnerUrl,
        slideshow_images: formData.slideshowImages,
        dark_logo_url: formData.darkLogoUrl,
        flatten_logo: formData.flattenLogo,
      };
      
      if (formData.password) {
        payload.password = formData.password;
      }
      
      await api.patch(`/api/v1/tenants/update/${tenantId}`, payload);
      
      // Save courses settings
      await coursesApi.put('/api/admin/settings', coursesSettings);

      alert('Platform settings updated successfully!');
      if (formData.password) {
        setFormData(prev => ({ ...prev, password: '' }));
      }
    } catch (err) {
      console.error("Failed to update tenant", err);
      alert('Failed to update platform profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-gray-500">Loading settings...</div>;

  return (
    <MotionRise>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Platform & AI Settings</h2>
          <p className="text-sm text-gray-500 mt-1">Super Admin configuration for BuilderOS.</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="bg-[#146ef5] hover:bg-[#105bd1] disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-all"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Platform Profile Settings (Spans full width on large screens) */}
        <div className="lg:col-span-2 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BuildingOfficeIcon className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-medium text-gray-900">Platform Profile</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Academy Name</label>
                <input type="text" name="name" value={formData.name} onChange={handleChange} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Short Name / Motto</label>
                <input type="text" name="shortName" value={formData.shortName} onChange={handleChange} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Platform Slug (URL)</label>
                <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden focus-within:border-[#146ef5] transition-colors">
                  <span className="px-4 py-2.5 bg-gray-50 text-gray-500 text-sm border-r border-gray-200">https://</span>
                  <input type="text" name="slug" value={formData.slug} onChange={handleChange} className="w-full px-4 py-2.5 text-sm focus:outline-none" />
                  <span className="px-4 py-2.5 bg-gray-50 text-gray-500 text-sm border-l border-gray-200">.ofia.shop</span>
                </div>
              </div>
              <div className="pt-4 mt-4 border-t border-gray-100">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Custom Domain</label>
                    <p className="text-xs text-gray-500">Custom domains are managed by Platform Administration.</p>
                  </div>
                  {formData.customDomain ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                      Default Subdomain Only
                    </span>
                  )}
                </div>

                {formData.customDomain ? (
                  <div className="mt-3 space-y-3">
                    <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5">
                      <div>
                        <span className="text-xs text-gray-500 font-medium mr-2">Domain:</span>
                        <span className="font-mono text-sm font-semibold text-blue-600">{formData.customDomain}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => checkDnsPropagation(formData.customDomain)}
                        disabled={dnsCheckLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-xs font-semibold text-gray-700 transition-colors disabled:opacity-50"
                      >
                        <ArrowPathIcon className={`w-3.5 h-3.5 ${dnsCheckLoading ? 'animate-spin' : ''}`} />
                        {dnsCheckLoading ? 'Checking...' : 'Check DNS'}
                      </button>
                    </div>

                    {dnsCheckResult && (
                      <div
                        className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                          dnsCheckResult.status === 'PROPAGATED'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : dnsCheckResult.status === 'INVALID_DOMAIN'
                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold flex items-center gap-1.5">
                            {dnsCheckResult.status === 'PROPAGATED' ? (
                              <>
                                <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
                                DNS Propagated & Active
                              </>
                            ) : dnsCheckResult.status === 'INVALID_DOMAIN' ? (
                              <>
                                <ExclamationTriangleIcon className="w-4 h-4 text-rose-600" />
                                Invalid Domain Format
                              </>
                            ) : (
                              <>
                                <ClockIcon className="w-4 h-4 text-amber-600" />
                                {dnsCheckResult.status === 'MISCONFIGURED' ? 'DNS Record Mismatch' : 'Waiting for DNS Propagation'}
                              </>
                            )}
                          </span>
                          {dnsCheckResult.vercelVerified && (
                            <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                              Vercel Verified
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed opacity-90">{dnsCheckResult.message}</p>
                        {dnsCheckResult.detected && (dnsCheckResult.detected.cname?.length > 0 || dnsCheckResult.detected.a?.length > 0) && (
                          <div className="pt-1 text-[11px] font-mono opacity-80">
                            {dnsCheckResult.detected.cname?.length > 0 && (
                              <div>Detected CNAME: {dnsCheckResult.detected.cname.join(', ')}</div>
                            )}
                            {dnsCheckResult.detected.a?.length > 0 && (
                              <div>Detected A: {dnsCheckResult.detected.a.join(', ')}</div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl">
                      <div 
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => setShowDnsConfig(!showDnsConfig)}
                      >
                        <p className="text-sm font-semibold text-blue-900">DNS Configuration Instructions</p>
                        {showDnsConfig ? (
                          <ChevronUpIcon className="w-4 h-4 text-blue-900" />
                        ) : (
                          <ChevronDownIcon className="w-4 h-4 text-blue-900" />
                        )}
                      </div>
                      {showDnsConfig && (
                        <div className="mt-2">
                          <p className="text-xs text-blue-800 mb-3">Add the following DNS record in your domain registrar's DNS settings (e.g. Cloudflare, Namecheap, GoDaddy):</p>
                          <div className="bg-white p-3 rounded-lg border border-blue-100 font-mono text-xs text-slate-700 flex flex-col gap-2">
                            <div className="flex gap-4">
                              <span className="w-20 font-bold text-gray-400">Type:</span>
                              <span className="font-semibold">{formData.customDomain.split('.').length > 2 ? 'CNAME' : 'A'}</span>
                            </div>
                            <div className="flex gap-4">
                              <span className="w-20 font-bold text-gray-400">Name:</span>
                              <span className="font-semibold">{formData.customDomain.split('.').length > 2 ? formData.customDomain.split('.')[0] : '@'}</span>
                            </div>
                            <div className="flex gap-4">
                              <span className="w-20 font-bold text-gray-400">Value:</span>
                              <span className="font-semibold">{formData.customDomain.split('.').length > 2 ? 'cname.vercel-dns.com' : '76.76.21.21'}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs text-gray-500 leading-relaxed">
                    Your platform is accessible on <span className="font-mono font-medium text-gray-800">{formData.slug ? `${formData.slug}.ofia.shop` : 'your subdomain'}</span>. To link your own branded custom domain (e.g. <code>academy.yourbrand.com</code>), please contact your Platform Administrator.
                  </div>
                )}
              </div>
                            <div className="pt-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Platform Logo (Primary)</label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {formData.logoUrl ? (
                      <img src={formData.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <PhotoIcon className="w-6 h-6 text-gray-400" />
                    )}
                  </div>
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload} />
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingLogo}
                    className="text-sm font-medium text-[#146ef5] hover:text-[#105bd1] transition-colors disabled:opacity-50"
                  >
                    {uploadingLogo ? 'Uploading...' : 'Upload primary logo'}
                  </button>
                </div>
              </div>
              
              <div className="pt-4 mt-2 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-2">Dark Background Logo (Optional)</label>
                <p className="text-xs text-gray-500 mb-3">Upload a white/bright version of your logo for dark backgrounds.</p>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl border border-gray-200 bg-[#001f3f] flex items-center justify-center overflow-hidden">
                    {formData.darkLogoUrl ? (
                      <img src={formData.darkLogoUrl} alt="Dark Logo" className="w-full h-full object-contain" />
                    ) : (
                      <PhotoIcon className="w-6 h-6 text-gray-400 opacity-50" />
                    )}
                  </div>
                  <input type="file" ref={darkFileInputRef} className="hidden" accept="image/*" onChange={handleDarkLogoUpload} />
                  <button 
                    onClick={() => darkFileInputRef.current?.click()}
                    disabled={uploadingDarkLogo}
                    className="text-sm font-medium text-[#146ef5] hover:text-[#105bd1] transition-colors disabled:opacity-50"
                  >
                    {uploadingDarkLogo ? 'Uploading...' : 'Upload dark logo'}
                  </button>
                </div>

              <div className="pt-4 mt-2 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-2">Landing Page Hero Image</label>
                <p className="text-xs text-gray-500 mb-3">Upload a banner or illustration for your landing page.</p>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-16 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {formData.heroUrl ? (
                      <img src={formData.heroUrl} alt="Hero" className="w-full h-full object-cover" />
                    ) : (
                      <PhotoIcon className="w-6 h-6 text-gray-400" />
                    )}
                  </div>
                  <input type="file" ref={heroFileInputRef} className="hidden" accept="image/*" onChange={handleHeroUpload} />
                  <button 
                    onClick={() => heroFileInputRef.current?.click()}
                    disabled={uploadingHero}
                    className="text-sm font-medium text-[#146ef5] hover:text-[#105bd1] transition-colors disabled:opacity-50"
                  >
                    {uploadingHero ? 'Uploading...' : 'Upload hero image'}
                  </button>
                </div>
              </div>
                
              <div className="pt-4 mt-2 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-2">Dashboard Preview Image</label>
                <p className="text-xs text-gray-500 mb-3">Upload the illustration shown next to your services grid.</p>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-16 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {formData.previewUrl ? (
                      <img src={formData.previewUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <PhotoIcon className="w-6 h-6 text-gray-400" />
                    )}
                  </div>
                  <input type="file" ref={previewFileInputRef} className="hidden" accept="image/*" onChange={handlePreviewUpload} />
                  <button 
                    onClick={() => previewFileInputRef.current?.click()}
                    disabled={uploadingPreview}
                    className="text-sm font-medium text-[#146ef5] hover:text-[#105bd1] transition-colors disabled:opacity-50"
                  >
                    {uploadingPreview ? 'Uploading...' : 'Upload preview image'}
                  </button>
                </div>
              </div>
              
              <div className="pt-4 mt-2 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-2">Learner Portal Image</label>
                <p className="text-xs text-gray-500 mb-3">Upload the second illustration shown on the landing page.</p>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-16 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {formData.learnerUrl ? (
                      <img src={formData.learnerUrl} alt="Learner" className="w-full h-full object-cover" />
                    ) : (
                      <PhotoIcon className="w-6 h-6 text-gray-400" />
                    )}
                  </div>
                  <input type="file" ref={learnerFileInputRef} className="hidden" accept="image/*" onChange={handleLearnerUpload} />
                  <button 
                    onClick={() => learnerFileInputRef.current?.click()}
                    disabled={uploadingLearner}
                    className="text-sm font-medium text-[#146ef5] hover:text-[#105bd1] transition-colors disabled:opacity-50"
                  >
                    {uploadingLearner ? 'Uploading...' : 'Upload learner image'}
                  </button>
                </div>
              </div>
              
              <div className="pt-4 mt-2 border-t border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-1">Cohort Slideshow Images</label>
                <p className="text-xs text-gray-500 mb-3">Upload images or enter URLs (comma separated) to display a slideshow on the cohort enrollment page.</p>
                <div className="flex gap-3 items-start">
                  <input 
                    type="text" 
                    name="slideshowImages" 
                    value={formData.slideshowImages} 
                    onChange={handleChange} 
                    placeholder="e.g. @img01, @img02, https://url.com/img.jpg"
                    className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" 
                  />
                  <input type="file" ref={slideshowFileInputRef} className="hidden" accept="image/*" multiple onChange={handleSlideshowUpload} />
                  <button 
                    type="button"
                    onClick={() => slideshowFileInputRef.current?.click()}
                    disabled={uploadingSlideshow}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {uploadingSlideshow ? 'Uploading...' : 'Upload Images'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between mt-5">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Flatten to white</p>
                    <p className="text-xs text-gray-500">Automatically make primary logo solid white on dark backgrounds if no dark logo is provided.</p>
                  </div>
                  <div 
                    className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors ${formData.flattenLogo ? 'bg-[#146ef5]' : 'bg-gray-200'}`}
                    onClick={() => setFormData({...formData, flattenLogo: !formData.flattenLogo})}
                  >
                    <div className={`w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 transition-transform ${formData.flattenLogo ? 'right-1' : 'left-1 shadow-sm'}`}></div>
                  </div>
                </div>
              </div>
              <div className="pt-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Brand Primary Color</label>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0 cursor-pointer relative">
                    <input 
                      type="color" 
                      name="primaryColor" 
                      value={formData.primaryColor} 
                      onChange={handleChange} 
                      className="absolute -top-2 -left-2 w-16 h-16 cursor-pointer" 
                    />
                  </div>
                  <input 
                    type="text" 
                    name="primaryColor" 
                    value={formData.primaryColor} 
                    onChange={handleChange} 
                    className="w-32 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#146ef5] transition-colors uppercase font-mono" 
                  />
                </div>
              </div>
              <div className="pt-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Brand Secondary Color</label>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0 cursor-pointer relative">
                    <input 
                      type="color" 
                      name="secondaryColor" 
                      value={formData.secondaryColor} 
                      onChange={handleChange} 
                      className="absolute -top-2 -left-2 w-16 h-16 cursor-pointer" 
                    />
                  </div>
                  <input 
                    type="text" 
                    name="secondaryColor" 
                    value={formData.secondaryColor} 
                    onChange={handleChange} 
                    className="w-32 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#146ef5] transition-colors uppercase font-mono" 
                  />
                </div>
              </div>
              <div className="pt-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Brand Accent Color</label>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-gray-200 flex-shrink-0 cursor-pointer relative">
                    <input 
                      type="color" 
                      name="accentColor" 
                      value={formData.accentColor} 
                      onChange={handleChange} 
                      className="absolute -top-2 -left-2 w-16 h-16 cursor-pointer" 
                    />
                  </div>
                  <input 
                    type="text" 
                    name="accentColor" 
                    value={formData.accentColor} 
                    onChange={handleChange} 
                    className="w-32 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#146ef5] transition-colors uppercase font-mono" 
                  />
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Public Contact Email</label>
                <input type="email" name="adminEmail" value={formData.adminEmail} onChange={handleChange} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Update Admin Password</label>
                <input type="password" name="password" placeholder="Enter new password to change..." value={formData.password} onChange={handleChange} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Contact Person & Public Phone</label>
                <div className="flex gap-3">
                  <input type="text" name="contactPerson" placeholder="Name" value={formData.contactPerson} onChange={handleChange} className="w-1/2 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
                  <input type="text" name="phone" placeholder="Phone" value={formData.phone} onChange={handleChange} className="w-1/2 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Public HQ Address</label>
                <input type="text" name="address" placeholder="e.g., 4th Floor, Tower C, Churchgate Plaza, Constitution Avenue, Central Business District, Abuja, Nigeria" value={formData.address} onChange={handleChange} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] transition-colors" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Plan Details</label>
                <input type="text" name="plan" value={formData.plan} readOnly className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-2.5 text-sm text-gray-600 focus:outline-none cursor-not-allowed" />
              </div>
            </div>
          </div>
        </div>

        
        {/* Mentor Payout Config */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <BanknotesIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-900">Mentor Earnings & Payouts</h3>
              <p className="text-xs text-gray-500">Configure how mentors are compensated for their cohorts.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Frontend Terminology</p>
                <p className="text-xs text-gray-500 mt-0.5">What should this role be called in the student dashboard?</p>
              </div>
              <select 
                className="border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#146ef5] bg-gray-50/50"
                value={coursesSettings.mentor_terminology}
                onChange={e => setCoursesSettings({...coursesSettings, mentor_terminology: e.target.value})}
              >
                <option value="Mentor">Mentor</option>
                <option value="Instructor">Instructor</option>
              </select>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Enable On-Platform Earnings</p>
                <p className="text-xs text-gray-500 mt-0.5">Toggle off if you handle payments off-platform.</p>
              </div>
              <div 
                className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${coursesSettings.enable_mentor_payouts ? 'bg-[#146ef5]' : 'bg-gray-200'}`}
                onClick={() => setCoursesSettings({...coursesSettings, enable_mentor_payouts: !coursesSettings.enable_mentor_payouts})}
              >
                <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform ${coursesSettings.enable_mentor_payouts ? 'right-1' : 'left-1 shadow-sm'}`}></div>
              </div>
            </div>
            
            {coursesSettings.enable_mentor_payouts && (
              <div className="pt-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Earning Model</label>
                <select 
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#146ef5] bg-gray-50/50"
                  value={coursesSettings.payout_model}
                  onChange={e => setCoursesSettings({...coursesSettings, payout_model: e.target.value})}
                >
                  <option value="BASE_PLUS_SLA">Base + SLA Bonus (Recommended)</option>
                  <option value="PAY_PER_ACTION">Pay-Per-Action (Granular)</option>
                  <option value="REVENUE_SHARE">Revenue Share</option>
                </select>
                <p className="text-xs text-gray-500 mt-2">
                  {coursesSettings.payout_model === 'BASE_PLUS_SLA' && 'Mentors get a fixed base pay per cohort, plus bonuses for fast reviews.'}
                  {coursesSettings.payout_model === 'PAY_PER_ACTION' && 'Mentors are paid a small fee per submission reviewed and per live class held.'}
                  {coursesSettings.payout_model === 'REVENUE_SHARE' && 'Mentors earn a percentage of the total tuition paid by students in their cohort.'}
                </p>
              </div>
            )}
          </div>
        </div>


        {/* Checkout & Pricing Config */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BanknotesIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-900">Checkout & Pricing</h3>
              <p className="text-xs text-gray-500">Configure tuition and discount behavior for students.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Enable Upfront Discount</p>
                <p className="text-xs text-gray-500 mt-0.5">Offer a discount to students who pay full tuition at once.</p>
              </div>
              <div 
                className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${coursesSettings.enable_upfront_discount ? 'bg-[#146ef5]' : 'bg-gray-200'}`}
                onClick={() => setCoursesSettings({...coursesSettings, enable_upfront_discount: !coursesSettings.enable_upfront_discount})}
              >
                <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${coursesSettings.enable_upfront_discount ? 'right-1' : 'left-1'}`}></div>
              </div>
            </div>
            
            {coursesSettings.enable_upfront_discount && (
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-gray-900">Upfront Discount Amount (₦)</p>
                  <p className="text-xs text-gray-500 mt-0.5">Discount applied when a student pays the full tuition upfront.</p>
                </div>
                <input 
                  type="number" 
                  value={coursesSettings.upfront_discount_amount} 
                  onChange={(e) => setCoursesSettings({...coursesSettings, upfront_discount_amount: parseInt(e.target.value) || 0})}
                  className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-32 text-right focus:outline-none focus:border-[#146ef5]" 
                />
              </div>
            )}
            
            <div className="flex items-center justify-between py-3 border-t border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Enable Installment Plan</p>
                <p className="text-xs text-gray-500 mt-0.5">Allow students to split their tuition into monthly payments.</p>
              </div>
              <div 
                className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${coursesSettings.enable_installments ? 'bg-[#146ef5]' : 'bg-gray-200'}`}
                onClick={() => setCoursesSettings({...coursesSettings, enable_installments: !coursesSettings.enable_installments})}
              >
                <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${coursesSettings.enable_installments ? 'right-1' : 'left-1'}`}></div>
              </div>
            </div>

            {coursesSettings.enable_installments && (
              <div className="flex items-center justify-between py-3 border-t border-gray-100">
                <div>
                  <p className="font-medium text-gray-900">Force Card for Installments</p>
                  <p className="text-xs text-gray-500 mt-0.5">Disable bank transfers for installments to guarantee automatic billing for future months.</p>
                </div>
                <div 
                  className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${coursesSettings.require_card_for_installments ? 'bg-[#146ef5]' : 'bg-gray-200'}`}
                  onClick={() => setCoursesSettings({...coursesSettings, require_card_for_installments: !coursesSettings.require_card_for_installments})}
                >
                  <div className={`w-4 h-4 bg-white rounded-full absolute top-1 shadow-sm transition-all ${coursesSettings.require_card_for_installments ? 'right-1' : 'left-1'}`}></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Media Storage & Plan Quota */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <PhotoIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-medium text-gray-900">Media Storage &amp; Plan Quota</h3>
                <p className="text-xs text-gray-500">Platform-managed video, audio, and document storage</p>
              </div>
            </div>
            {mediaUsage?.plan && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                {mediaUsage.plan}
              </span>
            )}
          </div>

          {mediaUsage ? (() => {
            const pct = mediaUsage.quota_bytes > 0
              ? Math.min(100, Math.round((mediaUsage.used_bytes / mediaUsage.quota_bytes) * 100))
              : 0;
            const isNearLimit = pct >= 80;
            return (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-gray-700">
                      {formatBytes(mediaUsage.used_bytes)} of {formatBytes(mediaUsage.quota_bytes)} used
                    </span>
                    <span className={`font-semibold ${isNearLimit ? 'text-amber-600' : 'text-gray-600'}`}>
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${isNearLimit ? 'bg-amber-500' : 'bg-[#146ef5]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {isNearLimit && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>Your academy has used over 80% of its plan storage. Upgrade your plan or remove unused media to avoid upload interruptions.</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Max Single File Size</p>
                    <p className="font-semibold text-gray-900 mt-0.5">{formatBytes(mediaUsage.max_file_size_bytes)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Uploaded Assets</p>
                    <p className="font-semibold text-gray-900 mt-0.5">{mediaUsage.asset_count} files</p>
                  </div>
                </div>
              </div>
            );
          })() : (
            <p className="text-sm text-gray-400">Loading storage usage...</p>
          )}
        </div>

        {/* AI Config */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-[#146ef5] flex items-center justify-center">
              <SparklesIcon className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-medium text-gray-900">AI Features</h3>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Quiz & Assignment Generator</p>
                <p className="text-xs text-gray-500 mt-0.5">Enable AI to auto-generate quizzes for modules.</p>
              </div>
              <div className="w-12 h-6 bg-[#146ef5] rounded-full relative cursor-pointer">
                <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-1"></div>
              </div>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Mentor AI Assistant</p>
                <p className="text-xs text-gray-500 mt-0.5">Surface risk alerts to mentors based on student activity.</p>
              </div>
              <div className="w-12 h-6 bg-[#146ef5] rounded-full relative cursor-pointer">
                <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-1"></div>
              </div>
            </div>
            <div className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium text-gray-900">AI Cost Monitoring limit</p>
                <p className="text-xs text-gray-500 mt-0.5">Pause generation when monthly token limit is reached.</p>
              </div>
              <input type="text" value="₦50,000 / mo" className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-32 text-center" readOnly />
            </div>
          </div>
        </div>

        {/* General Settings */}
        <div className="bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center">
              <CogIcon className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-medium text-gray-900">Platform Permissions</h3>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Allow Open Registration</p>
                <p className="text-xs text-gray-500 mt-0.5">Students can join waitlist without invitation.</p>
              </div>
              <div className="w-12 h-6 bg-[#146ef5] rounded-full relative cursor-pointer">
                <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-1"></div>
              </div>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">Enforce Hard Deadlines</p>
                <p className="text-xs text-gray-500 mt-0.5">Prevent project submission after due date.</p>
              </div>
              <div className="w-12 h-6 bg-gray-200 rounded-full relative cursor-pointer">
                <div className="w-4 h-4 bg-white rounded-full absolute left-1 top-1 shadow-sm"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionRise>
  );
}
