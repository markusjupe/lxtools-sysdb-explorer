Summary: lxtools sys db Explorer - iApps LX package (UI + audit extension)
Name: lxtools-sys-db-explorer
Version: 1.0.2
Release: 1
BuildArch: noarch
Group: Development/Tools
License: Proprietary
Packager: Markus Jupe

%define IAPP_INSTALL_DIR /var/config/rest/iapps/%{name}
%define _binary_payload w9.gzdio
%define _source_payload w9.gzdio
%define __os_install_post %{nil}

%description
Web UI to read sys db variables via iControl REST, show curated
explanations/best practices and apply controlled changes. Includes an
iControl LX worker at /mgmt/shared/lxtools-sys-db-explorer for audit logging
and Applications LX registration.

%prep
rm -rf %{_builddir}/%{name}-%{version}
mkdir -p %{_builddir}/%{name}-%{version}
cp -r %{main}/src/* %{_builddir}/%{name}-%{version}/

%install
rm -rf $RPM_BUILD_ROOT
mkdir -p $RPM_BUILD_ROOT%{IAPP_INSTALL_DIR}
cp -r %{_builddir}/%{name}-%{version}/* $RPM_BUILD_ROOT%{IAPP_INSTALL_DIR}/

%clean
rm -rf $RPM_BUILD_ROOT

%files
%defattr(-,restnoded,restnoded)
%{IAPP_INSTALL_DIR}
