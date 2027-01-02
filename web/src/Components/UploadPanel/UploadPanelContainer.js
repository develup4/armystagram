import React, { useState, useEffect } from 'react';
import axios from 'axios';
import UploadPanelPresenter from './UploadPanelPresenter';
import { UPLOAD } from './UploadPanelQueries';
import { useMutation } from 'react-apollo-hooks';
import { useInput } from '../Input';
import { toast } from 'react-toastify';

const UploadPanelContainer = ({ isLogin, loading, setMutationLoading }) => {
  const caption = useInput('');
  const [hashtags, setHashtags] = useState([]);

  useEffect(() => {
    const tags = caption.value.match(/#\S+/g);
    if (Array.isArray(tags) === true) {
      setHashtags(tags);
    } else {
      setHashtags([tags]);
    }
  }, [caption.value]);

  const addHashtag = (hashtag) => {
    console.log(hashtag.item.name);
    setHashtags((hashtags) => [...hashtags, hashtag.item.char]);
  };

  const [pictures, setPictures] = useState([]);
  const [previews, setPreviews] = useState([]);
  const uploadMutation = useMutation(UPLOAD);

  const onAddImage = (e) => {
    const files = [...e.target.files];
    files.map((file) => {
      let reader = new FileReader();
      reader.onloadend = () => {
        setPreviews((previews) => [...previews, reader.result]);
      };

      setPictures((pictures) => [...pictures, file]); // Need to array function to refresh
      reader.readAsDataURL(file);
      return files;
    });
  };

  const onUpload = async () => {
    // Prevent to overlap(double click)
    if (loading) {
      return;
    }

    if (!isLogin) {
      toast.error('로그인을 해야해요');
      return;
    }

    if (pictures.length === 0) {
      toast.error('카메라 모양 버튼을 눌러 사진을 먼저 추가하세요~');
      return;
    }

    try {
      setMutationLoading(true);

      const formData = new FormData();
      pictures.forEach((picture) => {
        formData.append('arrayOfFilesName', picture);
      });

      const { data: files } = await axios({
        method: 'POST',
        url: `${process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:4000' : 'https://armystagram-backend.herokuapp.com')}/api/upload`,
        data: formData,
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      // 글이 저장된 뒤에 새로고침한다. 기다리지 않으면 올리다가 끊긴다
      await uploadMutation({
        variables: {
          files,
          caption: caption.value,
          hashtags: hashtags.filter(Boolean),
        },
      });
      window.location.reload();
    } catch (e) {
      toast.error((e.response && e.response.data && e.response.data.error) || '올리지 못했어요. 잠시 뒤 다시 시도해 주세요');
    } finally {
      setMutationLoading(false);
    }
  };

  return (
    <UploadPanelPresenter
      caption={caption}
      hashtags={hashtags}
      addHashtag={addHashtag}
      previews={previews}
      onAddImage={onAddImage}
      onUpload={onUpload}
    />
  );
};

export default UploadPanelContainer;
