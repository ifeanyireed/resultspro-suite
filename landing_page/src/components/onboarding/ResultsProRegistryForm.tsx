import React from 'react';
import { IconMail as Mail, IconUser as User, IconMapPin as MapPin, IconMap as Map, IconLock as Lock } from '@tabler/icons-react';
import { NIGERIA_STATES_LGAS } from '../../utils/nigeriaStatesLgas';
import { PhoneOtpField } from './PhoneOtpField';

export interface RegistryFormData {
  name: string;
  email: string;
  phone: string;
  password?: string;
  address?: string;
  state?: string;
  lga?: string;
}

interface Props {
  data: RegistryFormData;
  onChange: (data: Partial<RegistryFormData>) => void;
  onVerifiedChange?: (isVerified: boolean) => void;
  onPhoneVerified?: (payload: { phone: string; verificationToken: string }) => void;
  isVerified?: boolean;
  otpRole?: string;

  // Feature Flags
  requireOtp?: boolean;
  requirePassword?: boolean;
  showAddress?: boolean;
  showStateLga?: boolean;
  readOnlyFields?: ('name' | 'email' | 'phone' | 'address' | 'state' | 'lga')[];
  showName?: boolean;
  showEmail?: boolean;
  showPhone?: boolean;
  namePlaceholder?: string;
  nameLabel?: string;
  customTopElement?: React.ReactNode;
}

export function ResultsProRegistryForm({
  data,
  onChange,
  onVerifiedChange,
  onPhoneVerified,
  isVerified = false,
  otpRole,
  requireOtp = true,
  requirePassword = true,
  showAddress = false,
  showStateLga = false,
  readOnlyFields = [],
  showName = true,
  showEmail = true,
  showPhone = true,
  namePlaceholder = 'Full Name',
  nameLabel = 'Full Name',
  customTopElement,
}: Props) {
  const passLength = (data.password || '').length >= 8;
  const passHasUpper = /[A-Z]/.test(data.password || '');
  const passHasNumber = /[0-9]/.test(data.password || '');
  const passHasSpecial = /[^A-Za-z0-9]/.test(data.password || '');

  const getPasswordStrength = () => {
    if (!data.password) return { score: 0, text: 'No Password', color: 'bg-slate-200' };
    let score = 0;
    if (passLength) score++;
    if (passHasUpper) score++;
    if (passHasNumber) score++;
    if (passHasSpecial) score++;

    if (score <= 1) return { score: 1, text: 'Weak', color: 'bg-rose-500' };
    if (score === 2) return { score: 2, text: 'Medium', color: 'bg-amber-500' };
    return { score: 3, text: 'Strong', color: 'bg-emerald-500' };
  };

  const passwordStrength = getPasswordStrength();

  const inputClass = 'focus:border-[#146ef5] focus:ring-1 focus:ring-[#146ef5] transition-all';
  const inputStyle = {
    padding: '0.75rem 1rem',
    border: '1px solid #e2e8f0',
    borderRadius: '4px',
    outline: 'none',
    fontSize: '0.875rem',
    width: '100%',
    background: 'white',
  };

  return (
    <div
      style={{
        padding: '2.5rem',
        border: '1px solid #e2e8f0',
        background: '#ffffff',
        boxShadow: '0 30px 60px rgba(0,0,0,0.02)',
        maxWidth: '800px',
        margin: '0 auto',
        width: '100%',
        borderRadius: '4px',
      }}
    >
      <div style={{ display: 'grid', gap: '1rem' }}>
        {customTopElement}

        {(showName || showEmail) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: showName && showEmail ? '1fr 1fr' : '1fr',
              gap: '1rem',
            }}
          >
            {showName && (
              <div className="relative">
                {nameLabel && (
                  <label
                    className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
                    style={{ marginTop: '0.75rem' }}
                  >
                    {nameLabel}
                  </label>
                )}
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder={namePlaceholder}
                    disabled={readOnlyFields.includes('name')}
                    value={data.name}
                    onChange={(e) => onChange({ name: e.target.value })}
                    className={inputClass}
                    style={{ ...inputStyle, paddingLeft: '2.5rem' }}
                  />
                </div>
              </div>
            )}
            {showEmail && (
              <div className="relative">
                <label
                  className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
                  style={{ marginTop: '0.75rem' }}
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="Email Address"
                    disabled={readOnlyFields.includes('email')}
                    value={data.email}
                    onChange={(e) => onChange({ email: e.target.value })}
                    className={inputClass}
                    style={{ ...inputStyle, paddingLeft: '2.5rem' }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {showPhone && (
          <PhoneOtpField
            phone={data.phone}
            onPhoneChange={(phone) => onChange({ phone })}
            isVerified={isVerified}
            onVerifiedChange={onVerifiedChange}
            onPhoneVerified={onPhoneVerified}
            requireOtp={requireOtp}
            disabled={readOnlyFields.includes('phone')}
            email={data.email}
            role={otpRole}
            inputClassName={inputClass}
            inputStyle={inputStyle}
          />
        )}

        {showAddress && (
          <div>
            <label
              className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
              style={{ marginTop: '0.75rem' }}
            >
              Office/Home Address
            </label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Office/Home Address"
                disabled={readOnlyFields.includes('address')}
                value={data.address || ''}
                onChange={(e) => onChange({ address: e.target.value })}
                className={inputClass}
                style={{ ...inputStyle, paddingLeft: '2.5rem' }}
              />
            </div>
          </div>
        )}

        {showStateLga && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
                style={{ marginTop: '0.75rem' }}
              >
                State
              </label>
              <div className="relative">
                <Map className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <select
                  value={data.state || ''}
                  disabled={readOnlyFields.includes('state')}
                  onChange={(e) => {
                    onChange({ state: e.target.value, lga: '' });
                  }}
                  className={inputClass}
                  style={{
                    ...inputStyle,
                    appearance: 'none',
                    paddingLeft: '2.5rem',
                    fontSize: '13px',
                  }}
                >
                  <option value="" style={{ fontSize: '13px' }}>
                    Select State
                  </option>
                  {Object.keys(NIGERIA_STATES_LGAS)
                    .sort()
                    .map((s) => (
                      <option key={s} value={s} style={{ fontSize: '13px' }}>
                        {s}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div>
              <label
                className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
                style={{ marginTop: '0.75rem' }}
              >
                LGA
              </label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <select
                  value={data.lga || ''}
                  disabled={readOnlyFields.includes('lga') || !data.state}
                  onChange={(e) => onChange({ lga: e.target.value })}
                  className={`${inputClass} disabled:opacity-50 disabled:bg-slate-100 disabled:cursor-not-allowed`}
                  style={{
                    ...inputStyle,
                    appearance: 'none',
                    paddingLeft: '2.5rem',
                    fontSize: '13px',
                  }}
                >
                  <option value="" style={{ fontSize: '13px' }}>
                    Select LGA
                  </option>
                  {data.state &&
                    NIGERIA_STATES_LGAS[data.state]
                      ?.sort()
                      .map((l) => (
                        <option key={l} value={l} style={{ fontSize: '13px' }}>
                          {l}
                        </option>
                      ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {requirePassword && (
          <div>
            <label
              className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
              style={{ marginTop: '0.75rem' }}
            >
              Account Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="password"
                placeholder="Password (Min. 6 characters)"
                value={data.password || ''}
                onChange={(e) => onChange({ password: e.target.value })}
                className={inputClass}
                style={{ ...inputStyle, paddingLeft: '2.5rem' }}
              />
            </div>

            {data.password && (
              <div style={{ marginTop: '0.5rem', padding: '0 0.5rem' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.75rem',
                    fontWeight: 'bold',
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                    marginBottom: '0.25rem',
                  }}
                >
                  <span>Strength: {passwordStrength.text}</span>
                </div>
                <div
                  style={{
                    height: '4px',
                    width: '100%',
                    background: '#f1f5f9',
                    borderRadius: '2px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      transition: 'all 0.5s',
                      width: `${(passwordStrength.score / 3) * 100}%`,
                      background:
                        passwordStrength.score === 0
                          ? '#ef4444'
                          : passwordStrength.score === 1
                          ? '#f59e0b'
                          : passwordStrength.score === 2
                          ? '#3b82f6'
                          : '#10b981',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
