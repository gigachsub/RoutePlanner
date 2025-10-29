import React, { useState, useEffect, useCallback } from 'react';
import { getOptimalRoute, getAddressFromDescription } from './services/geminiService';
import type { UserLocation, GroundingChunk } from './types';

const LocationIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
  </svg>
);

const MapIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M12 1.586l-4 4v12.828l4-4V1.586zM10 0a1 1 0 011 1v18a1 1 0 01-1.707.707l-6-6A1 1 0 013 13V7a1 1 0 011-1h1V1a1 1 0 011-1h4zm5 2a1 1 0 011 1v11l-4 4V7l4-4z" clipRule="evenodd" />
    </svg>
);

const MapPinIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
    </svg>
);

const Spinner = () => (
    <div className="flex justify-center items-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
    </div>
);

const App: React.FC = () => {
    const [addresses, setAddresses] = useState<string[]>([]);
    const [newAddress, setNewAddress] = useState<string>('');
    const [optimizedRoute, setOptimizedRoute] = useState<string[]>([]);
    const [googleMapsUrl, setGoogleMapsUrl] = useState<string>('');
    const [sources, setSources] = useState<GroundingChunk[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
    const [locationError, setLocationError] = useState<string | null>(null);

    const [isMapModalOpen, setIsMapModalOpen] = useState<boolean>(false);
    const [locationDescription, setLocationDescription] = useState<string>('');
    const [isFindingAddress, setIsFindingAddress] = useState<boolean>(false);
    const [foundAddress, setFoundAddress] = useState<string | null>(null);
    const [findAddressError, setFindAddressError] = useState<string | null>(null);


    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setUserLocation({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                    });
                    setLocationError(null);
                },
                (error) => {
                    setLocationError(`位置情報を取得できませんでした：${error.message}。ルートは住所のみに基づいて作成されます。`);
                }
            );
        } else {
            setLocationError("このブラウザは位置情報サービスに対応していません。");
        }
    }, []);

    const handleAddAddress = (e: React.FormEvent) => {
        e.preventDefault();
        if (newAddress.trim() && !addresses.includes(newAddress.trim())) {
            setAddresses([...addresses, newAddress.trim()]);
            setNewAddress('');
        }
    };

    const handleRemoveAddress = (indexToRemove: number) => {
        setAddresses(addresses.filter((_, index) => index !== indexToRemove));
    };

    const handleFindRoute = useCallback(async () => {
        if (addresses.length < 2) {
            setError('ルートを検索するには、少なくとも2つの住所を追加してください。');
            return;
        }

        setIsLoading(true);
        setError(null);
        setOptimizedRoute([]);
        setGoogleMapsUrl('');
        setSources([]);

        try {
            const result = await getOptimalRoute(addresses, userLocation);
            setOptimizedRoute(result.route);
            setGoogleMapsUrl(result.googleMapsUrl);
            setSources(result.sources);
        } catch (err) {
            setError(err instanceof Error ? err.message : '不明なエラーが発生しました。');
        } finally {
            setIsLoading(false);
        }
    }, [addresses, userLocation]);

    const handleClearAll = () => {
        setAddresses([]);
        setNewAddress('');
        setOptimizedRoute([]);
        setGoogleMapsUrl('');
        setSources([]);
        setError(null);
    };

    const handleOpenMapModal = () => {
        setIsMapModalOpen(true);
        setLocationDescription('');
        setFoundAddress(null);
        setFindAddressError(null);
    };

    const handleCloseMapModal = () => {
        setIsMapModalOpen(false);
    };

    const handleFindAddressFromDescription = async () => {
        if (!locationDescription.trim()) {
            setFindAddressError('場所の説明を入力してください。');
            return;
        }
        setIsFindingAddress(true);
        setFindAddressError(null);
        setFoundAddress(null);

        try {
            const address = await getAddressFromDescription(locationDescription, userLocation);
            setFoundAddress(address);
        } catch (err) {
            setFindAddressError(err instanceof Error ? err.message : '住所の検索中に不明なエラーが発生しました。');
        } finally {
            setIsFindingAddress(false);
        }
    };

    const handleAddFoundAddress = () => {
        if (foundAddress && !addresses.includes(foundAddress)) {
            setAddresses([...addresses, foundAddress]);
        }
        handleCloseMapModal();
    };

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-sans p-4 sm:p-6 lg:p-8">
            <div className="max-w-3xl mx-auto">
                <header className="text-center mb-8">
                    <h1 className="text-4xl sm:text-5xl font-bold text-sky-600 dark:text-sky-500">家庭訪問ルートプランナー</h1>
                    <p className="mt-2 text-lg text-slate-600 dark:text-slate-400">目的地を入力して、最も効率的なルートを見つけましょう。</p>
                </header>

                <main className="space-y-6">
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg">
                        <h2 className="text-2xl font-semibold mb-4">1. 目的地を追加</h2>
                        <form onSubmit={handleAddAddress} className="flex flex-col sm:flex-row gap-3">
                            <input
                                type="text"
                                value={newAddress}
                                onChange={(e) => setNewAddress(e.target.value)}
                                placeholder="住所を入力"
                                className="flex-grow px-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-sky-500 focus:outline-none"
                            />
                            <button type="submit" className="px-6 py-2 bg-gradient-to-r from-sky-500 to-sky-600 text-white font-semibold rounded-lg hover:from-sky-600 hover:to-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 dark:focus:ring-offset-slate-900 transition-all duration-200">
                                追加
                            </button>
                        </form>
                         <button 
                            onClick={handleOpenMapModal}
                            className="mt-3 w-full flex items-center justify-center px-6 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 dark:focus:ring-offset-slate-900 transition-all duration-200"
                        >
                            <MapPinIcon />
                            地図から追加
                        </button>
                        <ul className="mt-4 space-y-2">
                            {addresses.map((address, index) => (
                                <li key={index} className="flex justify-between items-center bg-slate-100 dark:bg-slate-700 p-3 rounded-lg">
                                    <span className="font-medium">{index + 1}. {address}</span>
                                    <button onClick={() => handleRemoveAddress(index)} className="text-red-500 hover:text-red-700 dark:hover:text-red-400 font-bold">
                                        &times;
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg">
                         <h2 className="text-2xl font-semibold mb-4">2. ルートを作成</h2>
                        {locationError && <p className="text-amber-600 dark:text-amber-500 text-sm mb-4">{locationError}</p>}
                        <div className="flex flex-col sm:flex-row gap-4">
                            <button
                                onClick={handleFindRoute}
                                disabled={isLoading || addresses.length < 2}
                                className="w-full flex items-center justify-center px-6 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 disabled:bg-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 dark:focus:ring-offset-slate-900 transition-colors duration-200"
                            >
                                {isLoading ? <Spinner /> : '最適なルートを検索'}
                            </button>
                            <button
                                onClick={handleClearAll}
                                className="w-full sm:w-auto px-6 py-3 bg-slate-500 text-white font-bold rounded-lg hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-400 dark:focus:ring-offset-slate-900 transition-colors duration-200"
                            >
                                すべてクリア
                            </button>
                        </div>
                    </div>
                    
                    {error && <p className="text-red-500 text-center bg-red-100 dark:bg-red-900/50 p-3 rounded-lg">{error}</p>}

                    {optimizedRoute.length > 0 && (
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg animate-fade-in">
                            <h2 className="text-2xl font-semibold mb-4 text-green-600 dark:text-green-500">最適化されたルート</h2>
                            <ol className="list-decimal list-inside space-y-3 mb-6">
                                {optimizedRoute.map((step, index) => (
                                    <li key={index} className="p-3 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-start">
                                        <span className="font-bold text-sky-600 dark:text-sky-500 mr-3">{index + 1}</span>
                                        <span className="flex-1">{step}</span>
                                    </li>
                                ))}
                            </ol>
                            <a
                                href={googleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full flex items-center justify-center px-6 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-slate-900 transition-colors duration-200"
                            >
                                <MapIcon />
                                Googleマップで開く
                            </a>

                            {sources.length > 0 && (
                                <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                                    <h3 className="text-lg font-semibold mb-2">情報源</h3>
                                    <ul className="text-sm space-y-1">
                                        {sources.map((source, index) => (
                                             source.maps?.uri && (
                                                <li key={`source-${index}`} className="truncate">
                                                    <a href={source.maps.uri} target="_blank" rel="noopener noreferrer" className="text-sky-600 dark:text-sky-400 hover:underline flex items-center">
                                                        <LocationIcon /> {source.maps.title}
                                                    </a>
                                                </li>
                                             )
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>
            {isMapModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4 animate-fade-in">
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl p-6 w-full max-w-md relative">
                        <button onClick={handleCloseMapModal} className="absolute top-3 right-3 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 text-2xl font-bold">&times;</button>
                        <h3 className="text-2xl font-bold mb-4">地図から目的地を追加</h3>
                        
                        <div className="space-y-4">
                            <p className="text-slate-600 dark:text-slate-400">場所の名前や説明を入力してください（例：「東京駅」、「渋谷のスクランブル交差点」）。</p>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <input
                                    type="text"
                                    value={locationDescription}
                                    onChange={(e) => setLocationDescription(e.target.value)}
                                    placeholder="例：東京タワー"
                                    className="flex-grow px-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-sky-500 focus:outline-none"
                                />
                                <button 
                                    onClick={handleFindAddressFromDescription} 
                                    disabled={isFindingAddress}
                                    className="px-6 py-2 bg-sky-600 text-white font-semibold rounded-lg hover:bg-sky-700 disabled:bg-slate-400 flex items-center justify-center"
                                >
                                    {isFindingAddress ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : '住所を検索'}
                                </button>
                            </div>

                            {findAddressError && <p className="text-red-500 text-sm">{findAddressError}</p>}

                            {foundAddress && (
                                <div className="mt-4 p-4 bg-slate-100 dark:bg-slate-700 rounded-lg animate-fade-in">
                                    <p className="font-semibold">見つかった住所：</p>
                                    <p className="text-sky-600 dark:text-sky-400 my-2">{foundAddress}</p>
                                    <button 
                                        onClick={handleAddFoundAddress}
                                        className="w-full mt-2 px-6 py-2 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700"
                                    >
                                        この住所を追加
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default App;