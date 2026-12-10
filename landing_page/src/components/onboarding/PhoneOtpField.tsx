'use client';

import React, { useEffect, useState } from 'react';
import { IconCheck as Check, IconAlertCircle as AlertCircle, IconPhone as Phone } from '@tabler/icons-react';
import {
  sendPhoneVerificationOtp,
  verifyPhoneVerificationOtp,
} from '../../lib/trioOnboardingApi';

interface PhoneOtpFieldProps {
  phone: string;
  onPhoneChange: (phone: string) => void;
  isVerified?: boolean;
  onVerifiedChange?: (verified: boolean) => void;
  onPhoneVerified?: (payload: { phone: string; verificationToken: string }) => void;
  requireOtp?: boolean;
  disabled?: boolean;
  email?: string;
  role?: string;
  label?: string;
  placeholder?: string;
  inputClassName?: string;
  inputStyle?: React.CSSProperties;
}

const DEFAULT_INPUT_STYLE: React.CSSProperties = {
  padding: '0.75rem 1rem',
  border: '1px solid #e2e8f0',
  borderRadius: '4px',
  outline: 'none',
  fontSize: '0.875rem',
  width: '100%',
  background: 'white',
};

export function PhoneOtpField({
  phone,
  onPhoneChange,
  isVerified = false,
  onVerifiedChange,
  onPhoneVerified,
  requireOtp = true,
  disabled = false,
  email,
  role,
  label = 'Phone Number',
  placeholder = 'Phone Number (+234...)',
  inputClassName = 'focus:border-[#146ef5] focus:ring-1 focus:ring-[#146ef5] transition-all',
  inputStyle = DEFAULT_INPUT_STYLE,
}: PhoneOtpFieldProps) {
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const phoneDigits = (phone || '').replace(/\D/g, '');
  const canSendOtp = phoneDigits.length >= 10 && !otpSending && cooldown === 0 && !disabled;

  const handlePhoneEdit = (nextPhone: string) => {
    if (otpSent || isVerified || otpCode || otpError) {
      setOtpSent(false);
      setOtpCode('');
      setOtpError('');
      setOtpInfo('');
      if (isVerified) {
        onVerifiedChange?.(false);
      }
    }
    onPhoneChange(nextPhone);
  };

  const handleSendOtp = async () => {
    if (phoneDigits.length < 10) {
      setOtpError('Please enter a valid phone number first.');
      return;
    }
    setOtpSending(true);
    setOtpError('');
    setOtpInfo('');
    try {
      const res = await sendPhoneVerificationOtp(phone, {
        email,
        role,
        purpose: 'onboarding',
      });
      setOtpSent(true);
      setCooldown(45);
      setOtpInfo(
        `Verification SMS sent from ${res?.sender_id || 'ResultsPRO'} to ${phone}.`
      );
    } catch (err: any) {
      setOtpError(err?.message || 'Failed to send SMS verification code.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanCode = otpCode.trim();
    if (cleanCode.length < 6) {
      setOtpError('Enter the 6-digit code sent to your phone.');
      return;
    }
    setOtpVerifying(true);
    setOtpError('');
    try {
      const res = await verifyPhoneVerificationOtp(phone, cleanCode);
      if (res?.verified) {
        onVerifiedChange?.(true);
        onPhoneVerified?.({
          phone: res.phone,
          verificationToken: res.verification_token,
        });
        setOtpSent(false);
        setOtpInfo('');
      } else {
        setOtpError('Verification failed. Please check the code and try again.');
      }
    } catch (err: any) {
      setOtpError(err?.message || 'Invalid verification code.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleResetVerification = () => {
    setOtpSent(false);
    setOtpCode('');
    setOtpError('');
    setOtpInfo('');
    setCooldown(0);
    onVerifiedChange?.(false);
  };

  return (
    <div>
      {label && (
        <label
          className="block text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-2 pl-1"
          style={{ marginTop: '0.75rem' }}
        >
          {label}
        </label>
      )}
      <div style={{ position: 'relative' }}>
        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 z-10" />
        <input
          type="tel"
          placeholder={placeholder}
          disabled={disabled || (requireOtp && isVerified)}
          value={phone}
          onChange={(e) => handlePhoneEdit(e.target.value)}
          className={inputClassName}
          style={{
            ...inputStyle,
            paddingLeft: '2.5rem',
            paddingRight: requireOtp ? '9.5rem' : '1rem',
          }}
        />
        {requireOtp && !isVerified && (
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={!canSendOtp}
            className={`absolute right-1.5 top-1/2 -translate-y-1/2 h-[2.5rem] rounded-full font-bold text-xs flex items-center justify-center transition-all ${
              canSendOtp
                ? 'bg-[#146ef5] hover:bg-[#146ef5]/90 text-white shadow-md hover:-translate-y-[calc(50%+2px)]'
                : 'bg-[#708bf4]/50 text-white/80 pointer-events-none'
            }`}
            style={{ paddingLeft: '1.35rem', paddingRight: '1.35rem' }}
          >
            {otpSending
              ? 'Sending...'
              : cooldown > 0
              ? `Resend (${cooldown}s)`
              : otpSent
              ? 'Resend'
              : 'Send OTP'}
          </button>
        )}
        {requireOtp && isVerified && (
          <div
            style={{
              position: 'absolute',
              right: '0.85rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#10b981',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.8rem',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Check size={16} strokeWidth={3} /> Verified
            </span>
            {!disabled && (
              <button
                type="button"
                onClick={handleResetVerification}
                className="text-[11px] font-bold text-slate-400 hover:text-slate-700 underline"
              >
                Change
              </button>
            )}
          </div>
        )}
      </div>

      {requireOtp && !otpSent && otpError && (
        <span
          style={{
            fontSize: '0.75rem',
            color: '#f43f5e',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            marginTop: '0.5rem',
          }}
        >
          <AlertCircle size={12} /> {otpError}
        </span>
      )}

      {requireOtp && otpSent && !isVerified && (
        <div
          style={{
            padding: '1.5rem',
            background: '#f0f9ff',
            border: '1px solid #bae6fd',
            borderRadius: '4px',
            marginTop: '1rem',
          }}
        >
          <h4
            style={{
              fontSize: '1rem',
              fontWeight: 'bold',
              color: '#1e293b',
              marginBottom: '0.5rem',
              textShadow: 'none',
            }}
          >
            Verify Your Number
          </h4>
          <p
            style={{
              fontSize: '0.875rem',
              color: '#64748b',
              marginBottom: '1rem',
              textShadow: 'none',
            }}
          >
            {otpInfo || (
              <>
                We sent a 6-digit code from <strong style={{ textShadow: 'none' }}>ResultsPRO</strong> to{' '}
                <strong style={{ textShadow: 'none' }}>{phone}</strong>.
              </>
            )}
          </p>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <input
              type="text"
              inputMode="numeric"
              placeholder="000000"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={inputClassName}
              style={{
                flex: 1,
                padding: '0.85rem 1rem',
                border: '1px solid #e2e8f0',
                borderRadius: '4px',
                outline: 'none',
                fontSize: '1.25rem',
                textAlign: 'center',
                letterSpacing: '0.4em',
                fontWeight: '900',
                background: 'white',
              }}
            />
            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={otpCode.length < 6 || otpVerifying}
              className={`h-[2.75rem] rounded-full font-bold text-sm flex items-center justify-center transition-all ${
                !(otpCode.length < 6 || otpVerifying)
                  ? 'bg-[#146ef5] hover:bg-[#146ef5]/90 text-white shadow-md hover:-translate-y-0.5'
                  : 'bg-[#708bf4]/50 text-white/80 pointer-events-none'
              }`}
              style={{ paddingLeft: '2rem', paddingRight: '2rem' }}
            >
              {otpVerifying ? 'Verifying...' : 'Verify'}
            </button>
          </div>
          {otpError && (
            <span
              style={{
                fontSize: '0.75rem',
                color: '#f43f5e',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                marginTop: '0.5rem',
              }}
            >
              <AlertCircle size={12} /> {otpError}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
